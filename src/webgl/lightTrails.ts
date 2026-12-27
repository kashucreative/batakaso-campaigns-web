import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { createRandom } from '../lib/random';

export interface LightTrailsOptions {
  /** One colour per trail; the number of colours is the number of trails. */
  colors: readonly Color[];
  /** Points along each ribbon. */
  samples?: number;
  /** Sparkle particles scattered along each trail. */
  sparklesPerTrail?: number;
  seed?: number;
}

export interface LightTrails {
  readonly object: Group;
  readonly samples: number;
  /**
   * Scratch points, tail first and head last. Fill them with the positions of one trail,
   * then call `commit` for that trail.
   */
  readonly points: readonly Vector3[];
  /** Writes one trail from `points`. `halfWidth` is the half width at the head, in world units. */
  commit(index: number, halfWidth: number, alpha: number, time: number): void;
  /** Uploads what was committed since the last flush. */
  flush(): void;
  /** World-to-pixel factor for the sparkles: drawing-buffer height / (2 * tan(fov / 2)). */
  setPointScale(scale: number): void;
  dispose(): void;
}

const RIBBON_VERTEX = /* glsl */ `
  attribute float aAlpha;
  attribute vec3 aColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vUv = uv;
    vAlpha = aAlpha;
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/* A soft core plus a few fine parallel lines, brightest at the head and fading to the tail. */
const RIBBON_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float across = vUv.y;
    float along = pow(vUv.x, 1.6);
    float edge = 1.0 - across * across;
    float core = exp(-across * across * 5.0);
    float cell = across * 2.5;
    float distanceToLine = abs(fract(cell + 0.5) - 0.5);
    float line = 1.0 - smoothstep(0.0, fwidth(cell) * 1.3 + 0.0001, distanceToLine);
    float alpha = vAlpha * along * edge * (core * 0.42 + line * 0.55);
    vec3 color = mix(vColor, vec3(1.0), core * along * 0.3);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

const SPARKLE_VERTEX = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uScale;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vAlpha = aAlpha;
    vColor = aColor;
    gl_PointSize = max(1.5, aSize * uScale / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const SPARKLE_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float distanceToCentre = length(gl_PointCoord - 0.5);
    float alpha = vAlpha * smoothstep(0.5, 0.08, distanceToCentre);
    gl_FragColor = vec4(vColor, alpha);
    #include <colorspace_fragment>
  }
`;

interface SparkleSeed {
  along: number;
  side: number;
  phase: number;
  speed: number;
}

/**
 * Tapered light ribbons with sparkles, for objects in fast motion. All trails share one
 * ribbon mesh and one point cloud (two draw calls); there is no post-processing. The
 * caller owns the motion: every frame it fills `points` per trail and commits them.
 */
export function createLightTrails(options: LightTrailsOptions): LightTrails {
  const count = options.colors.length;
  const samples = Math.max(2, options.samples ?? 14);
  const perTrail = options.sparklesPerTrail ?? 7;
  const random = createRandom(options.seed ?? 1);
  const white = new Color(0xffffff);

  const points = Array.from({ length: samples }, () => new Vector3());
  const taper = Array.from({ length: samples }, (_, k) => (k / (samples - 1)) ** 0.75);

  // Ribbons: two vertices per sample.
  const vertexCount = count * samples * 2;
  const ribbonPosition = new Float32Array(vertexCount * 3);
  const ribbonAlpha = new Float32Array(vertexCount);
  const ribbonUv = new Float32Array(vertexCount * 2);
  const ribbonColor = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  options.colors.forEach((color, trail) => {
    for (let k = 0; k < samples; k += 1) {
      for (let side = 0; side < 2; side += 1) {
        const vertex = (trail * samples + k) * 2 + side;
        ribbonUv[vertex * 2] = k / (samples - 1);
        ribbonUv[vertex * 2 + 1] = side === 0 ? 1 : -1;
        color.toArray(ribbonColor, vertex * 3);
      }
      if (k < samples - 1) {
        const a = (trail * samples + k) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  });

  const ribbonGeometry = new BufferGeometry();
  const ribbonPositionAttribute = new BufferAttribute(ribbonPosition, 3).setUsage(DynamicDrawUsage);
  const ribbonAlphaAttribute = new BufferAttribute(ribbonAlpha, 1).setUsage(DynamicDrawUsage);
  ribbonGeometry.setAttribute('position', ribbonPositionAttribute);
  ribbonGeometry.setAttribute('aAlpha', ribbonAlphaAttribute);
  ribbonGeometry.setAttribute('uv', new BufferAttribute(ribbonUv, 2));
  ribbonGeometry.setAttribute('aColor', new BufferAttribute(ribbonColor, 3));
  ribbonGeometry.setIndex(indices);

  const ribbonMaterial = new ShaderMaterial({
    vertexShader: RIBBON_VERTEX,
    fragmentShader: RIBBON_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const ribbons = new Mesh(ribbonGeometry, ribbonMaterial);
  ribbons.frustumCulled = false;
  ribbons.renderOrder = -2;

  // Sparkles: a few tiny points per trail, every third one white.
  const sparkleCount = count * perTrail;
  const sparklePosition = new Float32Array(sparkleCount * 3);
  const sparkleAlpha = new Float32Array(sparkleCount);
  const sparkleSize = new Float32Array(sparkleCount);
  const sparkleColor = new Float32Array(sparkleCount * 3);
  const seeds: SparkleSeed[] = [];

  options.colors.forEach((color, trail) => {
    for (let m = 0; m < perTrail; m += 1) {
      const index = trail * perTrail + m;
      seeds.push({
        along: 0.08 + random() * 0.84,
        side: random() * 2 - 1,
        phase: random() * Math.PI * 2,
        speed: 5 + random() * 9,
      });
      sparkleSize[index] = 0.02 + random() * 0.035;
      (m % 3 === 0 ? white : color).toArray(sparkleColor, index * 3);
    }
  });

  const sparkleGeometry = new BufferGeometry();
  const sparklePositionAttribute = new BufferAttribute(sparklePosition, 3).setUsage(DynamicDrawUsage);
  const sparkleAlphaAttribute = new BufferAttribute(sparkleAlpha, 1).setUsage(DynamicDrawUsage);
  sparkleGeometry.setAttribute('position', sparklePositionAttribute);
  sparkleGeometry.setAttribute('aAlpha', sparkleAlphaAttribute);
  sparkleGeometry.setAttribute('aSize', new BufferAttribute(sparkleSize, 1));
  sparkleGeometry.setAttribute('aColor', new BufferAttribute(sparkleColor, 3));

  const scaleUniform = { value: 400 };
  const sparkleMaterial = new ShaderMaterial({
    uniforms: { uScale: scaleUniform },
    vertexShader: SPARKLE_VERTEX,
    fragmentShader: SPARKLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const sparkles = new Points(sparkleGeometry, sparkleMaterial);
  sparkles.frustumCulled = false;
  sparkles.renderOrder = -1;

  const object = new Group();
  object.add(ribbons, sparkles);

  return {
    object,
    samples,
    points,
    commit(index, halfWidth, alpha, time) {
      const tail = points[0];
      const head = points[samples - 1];
      if (!tail || !head || index < 0 || index >= count) return;

      // One perpendicular per trail, in the screen plane (the camera looks down -z).
      const dx = head.x - tail.x;
      const dy = head.y - tail.y;
      const length = Math.hypot(dx, dy);
      const px = length > 1e-5 ? -dy / length : 0;
      const py = length > 1e-5 ? dx / length : 1;

      for (let k = 0; k < samples; k += 1) {
        const point = points[k];
        if (!point) continue;
        const width = halfWidth * (taper[k] ?? 0);
        const vertex = (index * samples + k) * 2;
        const offset = vertex * 3;
        ribbonPosition[offset] = point.x + px * width;
        ribbonPosition[offset + 1] = point.y + py * width;
        ribbonPosition[offset + 2] = point.z;
        ribbonPosition[offset + 3] = point.x - px * width;
        ribbonPosition[offset + 4] = point.y - py * width;
        ribbonPosition[offset + 5] = point.z;
        ribbonAlpha[vertex] = alpha;
        ribbonAlpha[vertex + 1] = alpha;
      }

      const glow = Math.min(1, alpha * 1.5);
      for (let m = 0; m < perTrail; m += 1) {
        const sparkle = index * perTrail + m;
        const seed = seeds[sparkle];
        if (!seed) continue;
        const position = seed.along * (samples - 1);
        const from = Math.min(samples - 2, Math.floor(position));
        const mix = position - from;
        const a = points[from];
        const b = points[from + 1];
        if (!a || !b) continue;
        const spread = halfWidth * 1.5 * seed.side * (0.25 + 0.75 * seed.along);
        sparklePosition[sparkle * 3] = a.x + (b.x - a.x) * mix + px * spread;
        sparklePosition[sparkle * 3 + 1] = a.y + (b.y - a.y) * mix + py * spread;
        sparklePosition[sparkle * 3 + 2] = a.z + (b.z - a.z) * mix;
        const twinkle = 0.5 + 0.5 * Math.sin(time * seed.speed + seed.phase);
        sparkleAlpha[sparkle] = glow * (0.25 + 0.75 * twinkle);
      }
    },
    flush() {
      ribbonPositionAttribute.needsUpdate = true;
      ribbonAlphaAttribute.needsUpdate = true;
      sparklePositionAttribute.needsUpdate = true;
      sparkleAlphaAttribute.needsUpdate = true;
    },
    setPointScale(scale) {
      scaleUniform.value = scale;
    },
    dispose() {
      object.clear();
      ribbonGeometry.dispose();
      ribbonMaterial.dispose();
      sparkleGeometry.dispose();
      sparkleMaterial.dispose();
    },
  };
}

const FLASH_VERTEX = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FLASH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;

  void main() {
    float radius = length(vUv - 0.5) * 2.0;
    float hot = exp(-radius * radius * 34.0);
    float halo = exp(-radius * radius * 6.0);
    float alpha = uAlpha * (halo * 0.7 + hot * 0.6) * (1.0 - smoothstep(0.75, 1.0, radius));
    gl_FragColor = vec4(mix(uColor, vec3(1.0), hot), alpha);
    #include <colorspace_fragment>
  }
`;

export interface Flash {
  readonly mesh: Mesh;
  setAlpha(alpha: number): void;
  dispose(): void;
}

/** A soft radial burst of light on a camera-facing quad: accent halo with a white-hot centre. */
export function createFlash(color: Color): Flash {
  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    uniforms: { uColor: { value: color }, uAlpha: { value: 0 } },
    vertexShader: FLASH_VERTEX,
    fragmentShader: FLASH_FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  const alphaUniform = material.uniforms.uAlpha;

  return {
    mesh,
    setAlpha(alpha) {
      if (alphaUniform) alphaUniform.value = alpha;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
