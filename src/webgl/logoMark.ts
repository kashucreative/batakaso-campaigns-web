import {
  Color,
  DoubleSide,
  LinearMipmapLinearFilter,
  Mesh,
  PlaneGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  type Texture,
} from 'three';

/** Room around the logo for its halo, in the same units as the logo's size. */
const HALO_MARGIN = 0.6;

export interface LogoMarkOptions {
  /** A white-on-transparent logo image. The mark takes ownership and disposes it. */
  texture: Texture;
  /** Size of the logo in object units. */
  width: number;
  height: number;
  /** The renderer's limit; the mark uses up to 8x anisotropic filtering. */
  maxAnisotropy: number;
}

export interface LogoMark {
  readonly mesh: Mesh;
  /** Colour and peak opacity of the soft halo behind the logo. */
  setHalo(color: Color, strength: number): void;
  /** Opacity of the logo itself (not of its halo). Default 1. */
  setOpacity(opacity: number): void;
  /**
   * Fades the mark out towards two vertical screen edges, like a CSS mask: fully visible
   * between `left + width` and `right - width`, gone at `left` and `right` (drawing-buffer
   * pixels). `amount` 0 turns the fade off, 1 applies it in full. Default off.
   */
  setEdgeFade(left: number, right: number, width: number, amount: number): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vPosition;

  void main() {
    vPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/*
 * The logo is drawn in pure, unlit white from the image's alpha channel alone, so the colour
 * stored under transparent pixels can never show as a fringe. Behind it lies an elliptical
 * halo that fades to nothing well inside the quad: there is no visible rectangle or edge.
 */
const FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uLogoSize;
  uniform vec2 uQuadHalf;
  uniform vec3 uHaloColor;
  uniform float uHalo;
  uniform float uOpacity;
  uniform vec4 uEdge;
  varying vec2 vPosition;

  void main() {
    vec2 logoUv = vPosition / uLogoSize + 0.5;
    vec2 pixel = fwidth(logoUv) + 0.00001;
    vec2 inside = smoothstep(vec2(0.0), pixel, logoUv) * smoothstep(vec2(0.0), pixel, 1.0 - logoUv);
    float mark = texture2D(uMap, logoUv).a * inside.x * inside.y * uOpacity;

    float distance = length(vPosition / uQuadHalf);
    float halo = uHalo * exp(-distance * distance * 3.2) * (1.0 - smoothstep(0.75, 1.0, distance));

    float alpha = mark + (1.0 - mark) * halo;
    float edge = min(gl_FragCoord.x - uEdge.x, uEdge.y - gl_FragCoord.x) / max(uEdge.z, 0.0001);
    alpha *= mix(1.0, clamp(edge, 0.0, 1.0), uEdge.w);
    vec3 color = mix(uHaloColor, vec3(1.0), mark / max(alpha, 0.0001));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

/**
 * A partner logo as a bare, flat mark: no plate, border or outline, only the white logo
 * and a faint halo for presence. Double-sided, so the caller must keep it facing the
 * camera (a mark seen from behind is mirrored). Mipmaps and anisotropic filtering keep
 * it crisp when it is small or tilted.
 */
export function createLogoMark({ texture, width, height, maxAnisotropy }: LogoMarkOptions): LogoMark {
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  texture.needsUpdate = true;

  const quadWidth = width + HALO_MARGIN * 2;
  const quadHeight = height + HALO_MARGIN * 2;
  const geometry = new PlaneGeometry(quadWidth, quadHeight);
  const haloColor = new Color(0xffffff);
  const haloStrength = { value: 0 };
  const opacity = { value: 1 };
  const edge = { value: [0, 0, 1, 0] };

  const material = new ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uLogoSize: { value: [width, height] },
      uQuadHalf: { value: [quadWidth / 2, quadHeight / 2] },
      uHaloColor: { value: haloColor },
      uHalo: haloStrength,
      uOpacity: opacity,
      uEdge: edge,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });

  return {
    mesh: new Mesh(geometry, material),
    setHalo(color, strength) {
      haloColor.copy(color);
      haloStrength.value = strength;
    },
    setOpacity(value) {
      opacity.value = value;
    },
    setEdgeFade(left, right, width, amount) {
      const values = edge.value;
      values[0] = left;
      values[1] = right;
      values[2] = width;
      values[3] = amount;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
