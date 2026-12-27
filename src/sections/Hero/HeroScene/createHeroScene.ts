/*
 * LAZY: this module pulls in three.js. Import it with a dynamic import() only
 * (see HeroScene.tsx); a static import would put three.js in an eager chunk.
 */
import { Color, Group, type Mesh, type Texture, TextureLoader, Vector3 } from 'three';
import { partners } from '../../../content/partners';
import { createStage } from '../../../webgl/createStage';
import { createFlash, createLightTrails, type LightTrails } from '../../../webgl/lightTrails';
import { createLogoMark, type LogoMark } from '../../../webgl/logoMark';
import {
  KEEP_OUT,
  LAYOUT_UNIT,
  LOGO_SCALE,
  LOGO_UNIT_HEIGHT,
  burstParams,
  pickLayoutVariant,
  selectLogoMarks,
  type BurstParams,
  type LayoutVariant,
  type LogoMarkSpec,
} from './layout';
import { PHONES_NARROW_QUERY, type HeroComposition } from './targets';

/**
 * One landing target as it is laid out in the page, measured by the host: a logo `img` that
 * takes over from a flying logo. All lengths are CSS pixels from the top-left corner of the
 * scene's host element.
 */
export interface LandingSlot {
  /** Centre and height of the image. */
  x: number;
  y: number;
  height: number;
  /** Opacity at which the page draws it. */
  opacity: number;
  /** The banner row fades its logos out towards its left and right edge, over `width` at each end. */
  fade: { left: number; right: number; width: number } | null;
}

/** The landing targets on the page, by target id (see `LogoMarkSpec.target`). */
export interface LandingMeasure {
  /** Size of the scene's host element. */
  width: number;
  height: number;
  /** Only targets that are on screen; a partner's name is its slot in the banner row. */
  slots: ReadonlyMap<string, LandingSlot>;
}

/** Development only: a part of the page the logos must stay clear of at the top of the pop (host CSS pixels). */
export interface KeepOutRect {
  label: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface HeroSceneOptions {
  /** `--color-accent`, read from the design tokens by the host. */
  accent: string;
  /** Which composition to fly. Default `partners`. */
  composition?: HeroComposition;
  /** Measures the targets the logos land on. Null while there is nothing to measure. */
  measureTargets(): LandingMeasure | null;
  /** Development only: what the logos must stay clear of (the mockups composition is checked against it). */
  measureKeepOut?(): readonly KeepOutRect[];
  /** Accept software rendering (development only). */
  allowSoftware?: boolean;
  /** Aborting tears the scene down, also while it is still initialising. */
  signal?: AbortSignal;
  /** Called once, around the moment the logos leave for their targets: the cue for the lever and the headline. */
  onSettle?(): void;
  /** Called once, when every logo lies on its target: the page may take over. */
  onLanded?(): void;
  /** Development only: freeze the clock at this many seconds after the burst, to capture a frame. */
  freezeAt?: number;
}

export interface HeroSceneController {
  /** Starts the entrance: burst from the centre, short hang, glide into the banner row. Only the first call counts. */
  playBurst(): void;
  dispose(): void;
}

/** A partner logo, loaded and ready to place. Sizes are in object units. */
interface Logo {
  /** One mark per copy on stage; the first owns `texture`, later ones own a clone of it. */
  marks: LogoMark[];
  texture: Texture;
  width: number;
  height: number;
}

/** A mark's fade towards two screen edges, in drawing-buffer pixels (see `LogoMark.setEdgeFade`). */
interface EdgeFade {
  left: number;
  right: number;
  width: number;
  amount: number;
}

interface Actor {
  spec: LogoMarkSpec;
  burst: BurstParams;
  mark: LogoMark;
  /** Carries position and the stretch along the flight direction. */
  pivot: Group;
  object: Mesh;
  /** Where the burst takes the logo: its anchor in the layout. */
  rest: Vector3;
  /** Scale at the top of the pop. */
  scale: number;
  /** The layout unit at the actor's depth, in world units. */
  unit: number;
  /** Height of the logo in object units. */
  height: number;
  /** Half the logo's size, in object units. */
  halfWidth: number;
  halfHeight: number;
  /** Unit vector perpendicular to the flight direction, in the screen plane. */
  perpX: number;
  perpY: number;
  /** Where the logo lands: the centre of its target, and the scale that gives it the target's height. */
  slot: Vector3;
  slotScale: number;
  /** The target's opacity, and its edge fade (the banner row's). */
  slotOpacity: number;
  fade: EdgeFade;
  /** Seconds after the burst starts at which the logo leaves for its slot. */
  glideStart: number;
}

const CAMERA_FOV = 34;
const CAMERA_DISTANCE = 10;

/** Burst: logos launch from the centre of the screen, small and deep. */
const ORIGIN_Z = -7;
const START_SCALE = 0.04;
/** The camera starts slightly zoomed out and pushes in while the logos fly. */
const CAMERA_PUSH = 0.1;
/** Extra length along the flight direction at peak speed (the "motion blur" of the logo itself). */
const STRETCH = 0.22;

/**
 * Share of a logo's flight at which it has overshot its anchor and stands still for an
 * instant before the spring pulls it back: the top of the pop.
 */
const APEX = 0.64;
/** The logo hangs there for at least this long, still settling, before it leaves (s). */
const HANG = 0.15;
/** Flight from the top of the pop into the slot in the banner row (s). */
const GLIDE = 0.8;
/** The logos leave one after another, in the order of the row from left to right (s between two). */
const GLIDE_STAGGER = 0.055;
/**
 * A gliding logo starts to drop a moment before it starts to move sideways, which bends its
 * path into a shallow arc. Kept small: with a long lead the logos of a cluster all fall to
 * the same spot in the row before they spread out.
 */
const GLIDE_LEAD = 0.08;
/**
 * The cue for what follows the burst (the lever pull, then the headline), in seconds relative
 * to the first logo leaving for the row. The pull takes about 0.6 s, so on wide screens the
 * headline starts while the logos glide; narrow: later, because the logos from the top rows
 * cross the place of the headline on their way down to the row.
 */
const CUE = { wide: -0.15, narrow: 0.1 } as const;
/** The landed logos are drawn for this long before the page is told to take over (s). */
const LANDED_HOLD = 0.05;
/** The banner row lies in this plane; depth no longer matters once the logos are flat in the row. */
const SLOT_Z = 0;

/** Trails: the tail runs this far (in flight progress, 0..1) behind the head. */
const TRAIL_LAG = 0.2;
/** While a logo hangs, a short, faint streak stays behind it: it starts at this flight progress. */
const TRAIL_REST_START = 0.8;
const TRAIL_RESIDUE = 0.12;
/** Share of the glide over which that streak fades away. */
const TRAIL_FADE = 0.5;
/** Half width of the trail at its head, in object units (about the height of a logo). */
const TRAIL_WIDTH = 0.55;
const TRAIL_SAMPLES = 14;

/** Peak opacity of the soft halo behind a logo. It is gone by the time the logo lands. */
const HALO = { lime: 0.18, white: 0.1 } as const;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smoothstep = (from: number, to: number, value: number) => {
  const x = clamp01((value - from) / (to - from));
  return x * x * (3 - 2 * x);
};
const easeOutCubic = (value: number) => 1 - (1 - value) ** 3;
const easeInOutCubic = (value: number) => (value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2);

/**
 * Flight progress for normalised time 0..1: an explosive launch that decelerates hard,
 * overshoots the anchor by about 4% and settles (a damped spring, pinned to 1 at the end).
 */
function burstEase(tau: number): number {
  if (tau <= 0) return 0;
  if (tau >= 1) return 1;
  const x = tau ** 1.25;
  const spring = 1 - Math.exp(-4.6 * x) * Math.cos(4 * x);
  return spring + (1 - spring) * smoothstep(0.8, 1, tau);
}

/**
 * Builds the hero's 3D layer inside `host`: the partner logos as bare white marks that burst
 * from the centre, hang for a moment and glide into their slots in the partner banner row,
 * where the page's own (DOM) logos take over. Rejects if WebGL is unavailable, no logo
 * could be loaded, the banner row cannot be measured or the signal aborts.
 */
export async function createHeroScene(
  host: HTMLElement,
  options: HeroSceneOptions,
): Promise<HeroSceneController> {
  const { accent, signal, freezeAt, composition = 'partners' } = options;
  const abortError = () => new DOMException('Hero scene aborted', 'AbortError');
  if (signal?.aborted) throw abortError();

  let disposed = false;
  let playing = false;
  /** While true the scene is drawn off screen once, so shaders and buffers are ready for the burst. */
  let priming = true;
  let burstStart = 0;
  let burstLength = 1;
  /** Seconds after the burst starts: the first logo leaves for the row / the last one has landed. */
  let glideAt = 0;
  let landedAt = 0;
  let lastElapsed = 0;
  let gliding = false;
  let settleReported = false;
  let landed = false;
  let landedReported = false;
  let cast = '';
  let variant: LayoutVariant = 'wide';
  let zoom = 1;
  let actors: Actor[] = [];
  let trails: LightTrails | null = null;
  let maxAnisotropy = 1;

  const accentColor = new Color(accent);
  const white = new Color(0xffffff);
  const tanHalfFov = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const burstPoint = new Vector3();
  const logos = new Map<string, Logo>();

  // Nothing in this scene is lit: logos, trails and the flash are unlit and not tone mapped,
  // so it needs no lights and no environment map. The stage never runs in reduced motion:
  // the host does not load the scene then.
  const stage = createStage(host, {
    reducedMotion: false,
    allowSoftware: options.allowSoftware,
    fov: CAMERA_FOV,
    cameraDistance: CAMERA_DISTANCE,
    onFrame: ({ elapsed }) => pose(elapsed),
    onResize: () => arrange(),
    // A slow device drops to pixel ratio 1: everything measured in drawing-buffer pixels changes.
    onDowngrade: () => arrange(),
  });

  // From here on the stage exists: any failure must dispose it (canvas, context, observers).
  let flash: ReturnType<typeof createFlash>;
  try {
    flash = createFlash(accentColor);
  } catch (error) {
    stage.dispose();
    throw error;
  }
  const root = new Group();
  stage.scene.add(root);

  /** Loads the partner logos. A logo that fails to load is skipped; the others still show. */
  async function loadLogos(): Promise<void> {
    const loader = new TextureLoader();
    maxAnisotropy = stage.renderer.capabilities.getMaxAnisotropy();
    await Promise.allSettled(
      partners.map(async (partner) => {
        const texture = await loader.loadAsync(partner.src);
        if (disposed) {
          texture.dispose();
          return;
        }
        const height = partner.displayHeight / LOGO_UNIT_HEIGHT;
        const width = (height * partner.width) / partner.height;
        logos.set(partner.name, {
          marks: [createLogoMark({ texture, width, height, maxAnisotropy })],
          texture,
          width,
          height,
        });
      }),
    );
  }

  /** The `copy`-th mark of a logo (0 is the first). A further copy gets its own mark, made on demand. */
  function markOf(logo: Logo, copy: number): LogoMark {
    while (logo.marks.length <= copy) {
      const { width, height } = logo;
      logo.marks.push(createLogoMark({ texture: logo.texture.clone(), width, height, maxAnisotropy }));
    }
    return logo.marks[copy] as LogoMark;
  }

  /** The parts of the page the logos must stay clear of, in normalised space (see layout.ts). */
  function keepOutZones(): readonly { label: string; x: readonly [number, number]; y: readonly [number, number] }[] {
    if (composition === 'partners') return variant === 'wide' ? KEEP_OUT : [];
    const { width, height } = stage.getSize();
    return (options.measureKeepOut?.() ?? []).map((rect) => ({
      label: rect.label,
      x: [(rect.left / width) * 2 - 1, (rect.right / width) * 2 - 1],
      y: [1 - (rect.bottom / height) * 2, 1 - (rect.top / height) * 2],
    }));
  }

  /** Development check: at the top of the pop every logo must lie inside the viewport and clear of the copy. */
  function reportMisplacedLogos(): void {
    const problems: string[] = [];
    const zones = keepOutZones();
    for (const actor of actors) {
      const view = stage.viewAt(actor.rest.z);
      const x = actor.rest.x / view.halfWidth;
      const y = actor.rest.y / view.halfHeight;
      const halfX = (actor.halfWidth * actor.scale) / view.halfWidth;
      const halfY = (actor.halfHeight * actor.scale) / view.halfHeight;
      if (Math.abs(x) + halfX > 1 || Math.abs(y) + halfY > 1) problems.push(`${actor.spec.id} leaves the viewport`);
      for (const zone of zones) {
        const overlaps =
          x + halfX > zone.x[0] && x - halfX < zone.x[1] && y + halfY > zone.y[0] && y - halfY < zone.y[1];
        if (overlaps) problems.push(`${actor.spec.id} overlaps the ${zone.label}`);
      }
    }
    if (problems.length) console.warn(`[HeroScene] ${problems.join('; ')}`);
  }

  /**
   * Reads where the landing targets are on the page. Each logo lands on its own target while
   * that is on screen, otherwise in its partner's slot in the banner row. Returns false (and
   * keeps the previous targets) when a logo has nowhere to land.
   */
  function measureTargets(): boolean {
    const measure = options.measureTargets();
    if (!measure || measure.width <= 0 || measure.height <= 0) return false;
    const resolved = actors.map(
      (actor) => (actor.spec.target === undefined ? undefined : measure.slots.get(actor.spec.target)) ??
        measure.slots.get(actor.spec.partner),
    );
    // Copies that land on the same image share its opacity: together they draw it once.
    const sharing = new Map<LandingSlot, number>();
    for (const slot of resolved) {
      if (!slot) return false;
      sharing.set(slot, (sharing.get(slot) ?? 0) + 1);
    }
    const { halfWidth, halfHeight } = stage.viewAt(SLOT_Z);
    const pixels = stage.renderer.domElement.width / measure.width;
    actors.forEach((actor, index) => {
      const slot = resolved[index];
      if (!slot) return;
      actor.slot.set(
        ((slot.x / measure.width) * 2 - 1) * halfWidth,
        (1 - (slot.y / measure.height) * 2) * halfHeight,
        SLOT_Z,
      );
      actor.slotScale = ((slot.height / measure.height) * 2 * halfHeight) / actor.height;
      actor.slotOpacity = 1 - (1 - slot.opacity) ** (1 / (sharing.get(slot) ?? 1));
      const { fade } = actor;
      fade.left = (slot.fade?.left ?? 0) * pixels;
      fade.right = (slot.fade?.right ?? 1) * pixels;
      fade.width = (slot.fade?.width ?? 1) * pixels;
      fade.amount = slot.fade ? 1 : 0;
    });
    return true;
  }

  /**
   * Each logo leaves once it has hung at the top of its own pop, and never before its turn:
   * the logos go one after another, in the order of their targets from left to right.
   */
  function scheduleGlides(): void {
    const apexOf = ({ burst }: Actor) => burst.delay + burst.duration * APEX;
    const firstLeaves = Math.min(...actors.map(apexOf)) + HANG;
    [...actors]
      .sort((a, b) => a.slot.x - b.slot.x)
      .forEach((actor, turn) => {
        actor.glideStart = Math.max(apexOf(actor) + HANG, firstLeaves + turn * GLIDE_STAGGER);
      });
    glideAt = Math.min(...actors.map((actor) => actor.glideStart));
    landedAt = Math.max(...actors.map((actor) => actor.glideStart)) + GLIDE;
  }

  /** The partners composition follows the viewport's shape; the mockups one follows the page (how many phones it shows). */
  function pickVariant(width: number, height: number): LayoutVariant {
    if (composition === 'partners') return pickLayoutVariant(width, height);
    return window.matchMedia(PHONES_NARROW_QUERY).matches ? 'narrow' : 'wide';
  }

  /** Chooses the composition for the current size, places every logo on its anchor and measures the targets. */
  function arrange(rebuild = false): void {
    const { width, height } = stage.getSize();
    variant = pickVariant(width, height);
    const specs = selectLogoMarks(width, height, composition, variant).filter((spec) => logos.has(spec.partner));
    const nextCast = `${variant}:${specs.map((spec) => spec.id).join()}`;
    const changed = rebuild || nextCast !== cast;

    if (changed) {
      cast = nextCast;
      root.clear();
      trails?.dispose();
      trails = createLightTrails({
        colors: specs.map((spec) => (spec.glow === 'lime' ? accentColor : white)),
        samples: TRAIL_SAMPLES,
        seed: 7,
      });
      root.add(flash.mesh, trails.object);

      const copies = new Map<string, number>();
      actors = specs.flatMap((spec) => {
        const logo = logos.get(spec.partner);
        if (!logo) return [];
        const copy = copies.get(spec.partner) ?? 0;
        copies.set(spec.partner, copy + 1);
        const mark = markOf(logo, copy);
        const object = mark.mesh;
        // pivot (position, stretch along the flight direction) > counter (undoes the pivot's turn) > logo
        const pivot = new Group();
        const counter = new Group();
        counter.add(object);
        pivot.add(counter);
        root.add(pivot);
        return [
          {
            spec,
            burst: burstParams(spec.id),
            mark,
            pivot,
            object,
            rest: new Vector3(),
            scale: 1,
            unit: 1,
            height: logo.height,
            halfWidth: logo.width / 2,
            halfHeight: logo.height / 2,
            perpX: 0,
            perpY: 1,
            slot: new Vector3(),
            slotScale: 1,
            slotOpacity: 1,
            fade: { left: 0, right: 1, width: 1, amount: 0 },
            glideStart: 0,
          },
        ];
      });
      burstLength = Math.max(1, ...actors.map(({ burst }) => burst.delay + burst.duration));
    }

    const share = LAYOUT_UNIT[variant];
    for (const actor of actors) {
      const { anchor, size, edgeInset } = actor.spec;
      const { halfWidth, halfHeight } = stage.viewAt(anchor.z);
      actor.unit = Math.min(halfWidth * share.width, halfHeight * share.height);
      actor.scale = size * LOGO_SCALE * actor.unit;
      actor.rest.set(
        anchor.x * halfWidth,
        edgeInset === undefined
          ? anchor.y * halfHeight
          : Math.sign(anchor.y) * (halfHeight - edgeInset * actor.unit),
        anchor.z,
      );

      // The flight is radial: turn the pivot so its x axis points along it.
      const length = Math.hypot(actor.rest.x, actor.rest.y) || 1;
      const dirX = actor.rest.x / length;
      const dirY = actor.rest.y / length;
      actor.perpX = -dirY;
      actor.perpY = dirX;
      const angle = Math.atan2(dirY, dirX);
      actor.pivot.rotation.z = angle;
      const counter = actor.pivot.children[0];
      if (counter) counter.rotation.z = -angle;
    }

    const flashView = stage.viewAt(ORIGIN_Z);
    flash.mesh.position.set(0, 0, ORIGIN_Z);
    flash.mesh.userData.unit = Math.min(flashView.halfWidth, flashView.halfHeight);
    trails?.setPointScale((stage.renderer.getPixelRatio() * height) / (2 * tanHalfFov));
    measureTargets();
    // The order of the glides follows the targets, so it is set once they are measured.
    if (changed) scheduleGlides();

    if (import.meta.env.DEV && changed) reportMisplacedLogos();
  }

  /** A point on an actor's flight path at progress `e` (0 = origin, 1 = anchor; may overshoot). */
  function pathPoint(actor: Actor, e: number, out: Vector3): Vector3 {
    const a = clamp01(e);
    const arc = 4 * a * (1 - a) * actor.burst.swirl * actor.unit;
    return out.set(
      actor.rest.x * e + actor.perpX * arc,
      actor.rest.y * e + actor.perpY * arc,
      ORIGIN_Z + (actor.rest.z - ORIGIN_Z) * e,
    );
  }

  function pose(elapsed: number): void {
    lastElapsed = elapsed;
    /** Seconds since the burst started. */
    const t = playing ? (freezeAt ?? elapsed - burstStart) : 0;
    const showTrails = (playing && t < landedAt) || priming;

    // The page may have moved the targets since the last resize (fonts, late layout, a scrolled
    // fan): look again when the logos leave for them and once more when they are on them.
    if (playing && !gliding && t >= glideAt) {
      gliding = true;
      measureTargets();
    }
    if (playing && !landed && t >= landedAt) {
      landed = true;
      measureTargets();
    }

    root.visible = playing || priming;

    actors.forEach((actor, index) => {
      const { spec, burst, mark, pivot, object } = actor;
      const tau = clamp01((t - burst.delay) / burst.duration);
      const e = burstEase(tau);

      // The glide: an arc down into the slot (the drop leads the sideways move a little).
      const glide = clamp01((t - actor.glideStart) / GLIDE);
      const drop = easeInOutCubic(clamp01(glide / (1 - GLIDE_LEAD)));
      const slide = easeInOutCubic(clamp01((glide - GLIDE_LEAD) / (1 - GLIDE_LEAD)));
      const arrive = easeInOutCubic(glide);

      pathPoint(actor, e, burstPoint);
      const x = mix(burstPoint.x, actor.slot.x, slide);
      const y = mix(burstPoint.y, actor.slot.y, drop);
      const z = mix(burstPoint.z, actor.slot.z, arrive);
      pivot.position.set(x, y, z);

      const grow = START_SCALE + (1 - START_SCALE) * Math.max(0, e) ** 0.85;
      const scale = mix(actor.scale * grow, actor.slotScale, arrive);
      object.scale.setScalar(scale);

      const speed = tau > 0 && tau < 1 ? (e - burstEase(Math.max(0, tau - 0.03))) / 0.03 : 0;
      pivot.scale.set(1 + STRETCH * clamp01(speed / 4), 1, 1);

      // In flight the logo twists around the view axis and tilts a little (see `burstParams`);
      // at the top of the pop it faces the camera, and it lies flat in the row when it lands.
      const away = (1 - tau) ** 3;
      const tilt = 1 - arrive;
      object.rotation.set(
        spec.rotation[0] * tilt + burst.tumble[0] * away,
        spec.rotation[1] * tilt + burst.tumble[1] * away,
        spec.rotation[2] * tilt + burst.tumble[2] * away,
      );

      // On the way to its target the logo becomes what the page will show: no halo, the
      // target's opacity and (in the row) the row's fade towards its two ends.
      const { fade } = actor;
      mark.setHalo(spec.glow === 'lime' ? accentColor : white, HALO[spec.glow] * tilt);
      mark.setOpacity(mix(1, actor.slotOpacity, arrive));
      mark.setEdgeFade(fade.left, fade.right, fade.width, fade.amount * arrive);

      if (trails && showTrails) {
        const tailE = Math.min(burstEase(clamp01(tau - TRAIL_LAG)), TRAIL_REST_START, e);
        const last = trails.samples - 1;
        const pullX = x - burstPoint.x;
        const pullY = y - burstPoint.y;
        trails.points.forEach((point, k) => {
          const along = k / last;
          pathPoint(actor, tailE + (e - tailE) * along, point);
          // The head of the streak stays with the logo when it leaves for the row.
          point.x += pullX * along * along;
          point.y += pullY * along * along;
        });
        const alpha =
          smoothstep(0, 0.05, tau) *
          (TRAIL_RESIDUE + (1 - TRAIL_RESIDUE) * (1 - smoothstep(0.3, 0.95, tau))) *
          (1 - smoothstep(0, TRAIL_FADE, glide));
        trails.commit(index, scale * TRAIL_WIDTH, priming ? 0 : alpha, elapsed);
      }
    });

    if (trails) {
      trails.object.visible = showTrails;
      if (showTrails) trails.flush();
    }

    // The flash at the origin.
    const flashAlpha = playing ? smoothstep(0, 0.05, t) * Math.exp(-t * 4.2) : 0;
    const flashUnit = typeof flash.mesh.userData.unit === 'number' ? flash.mesh.userData.unit : 1;
    flash.mesh.visible = flashAlpha > 0.004 || priming;
    flash.setAlpha(flashAlpha);
    flash.mesh.scale.setScalar(flashUnit * (0.35 + 1.5 * easeOutCubic(clamp01(t / 0.7))));

    // The push ends before the first logo lands, so the landing targets hold for zoom 1.
    const nextZoom = 1 - CAMERA_PUSH * (1 - easeOutCubic(clamp01(t / burstLength)));
    if (nextZoom !== zoom) {
      zoom = nextZoom;
      stage.camera.zoom = zoom;
      stage.camera.updateProjectionMatrix();
    }

    if (playing && !settleReported && t >= glideAt + CUE[variant]) {
      settleReported = true;
      options.onSettle?.();
    }
    if (playing && !landedReported && t >= landedAt + LANDED_HOLD) {
      landedReported = true;
      options.onLanded?.();
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    signal?.removeEventListener('abort', dispose);
    root.clear();
    stage.scene.clear();
    trails?.dispose();
    flash.dispose();
    for (const logo of logos.values()) for (const mark of logo.marks) mark.dispose();
    logos.clear();
    stage.dispose();
  }

  try {
    signal?.addEventListener('abort', dispose, { once: true });

    await loadLogos();
    if (disposed || signal?.aborted) throw abortError();
    if (logos.size === 0) throw new Error('Hero scene: no partner logo could be loaded');

    arrange(true);
    if (!measureTargets()) throw new Error('Hero scene: the landing targets could not be measured');
    pose(0);
    // Compile every shader before the first visible frame, without blocking the main thread.
    await stage.renderer.compileAsync(stage.scene, stage.camera);
    if (disposed || signal?.aborted) throw abortError();
    // Draw everything once so the buffers are uploaded too, then clear: the host is still hidden.
    stage.renderer.render(stage.scene, stage.camera);
    priming = false;
    root.visible = false;
    stage.renderer.render(stage.scene, stage.camera);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    playBurst() {
      if (disposed || playing) return;
      playing = true;
      burstStart = lastElapsed;
      stage.start();
    },
    dispose,
  };
}
