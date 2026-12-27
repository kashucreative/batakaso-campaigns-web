/*
 * LAZY: this module pulls in three.js. Import it with a dynamic import() only
 * (see HeroLever.tsx); a static import would put three.js in an eager chunk.
 */
import { AmbientLight, DirectionalLight } from 'three';
import { createStage } from '../../../webgl/createStage';
import { createEnvironment, type Environment } from '../../../webgl/environment';
import { createMaterials, type Materials } from '../../../webgl/materials';
import { createFrontLever, type FrontLever } from '../../../webgl/objects/frontLever';

export interface LeverSceneOptions {
  /** `--color-accent` and `--color-bg`, read from the design tokens by the host. */
  accent: string;
  background: string;
  /** Accept software rendering (the lever passes `true`: a small canvas that only draws while it moves). */
  allowSoftware?: boolean;
  /** Aborting tears the scene down, also while it is still initialising. */
  signal?: AbortSignal;
  /** Called on every pull, when the lever hits its stop: the reels may start. */
  onStop?(): void;
  /** Called when the pulled lever has come to rest at the bottom. Nothing moves until `release()`. */
  onSettled?(): void;
  /** Called when the released lever is back up. Nothing moves until the next `pull()`. */
  onReleased?(): void;
  /** Development only: freeze the clock at this many seconds after the pull started, to capture a frame. */
  freezeAt?: number;
}

export interface LeverSceneController {
  /**
   * Pulls the lever down, towards the viewer. Ignored unless it is up and still. By default it
   * stands in view for a moment first (the entrance); `immediate` pulls at once (a visitor's pull).
   */
  pull(options?: { immediate?: boolean }): void;
  /** Lets the pulled lever spring back up. Ignored unless it is down and still. */
  release(): void;
  /**
   * Draws the lever as it stands (up, still) without starting the loop: for a lever shown
   * without the entrance's pull. Its frame is drawn again on every resize from then on.
   */
  show(): void;
  dispose(): void;
}

/*
 * The view: straight at the plate. The host's box is 5.6 collar diameters tall and the
 * collar sits in its centre, which leaves room for the ball above (lever up) and below
 * (lever down), both enlarged by perspective because the arm leans out of the screen.
 */
const CAMERA_DISTANCE = 8;
const VIEW_HALF_HEIGHT = 2.8;
const CAMERA_FOV = (Math.atan(VIEW_HALF_HEIGHT / CAMERA_DISTANCE) * 360) / Math.PI;

/** Arm angles (see `FrontLever.setAngle`): up and leaning out of the screen / down and leaning out. */
const REST_ANGLE = 0.61;
const PULLED_ANGLE = 2.44;

/**
 * The lever stands in view, beside "Make marketing", for a moment before it moves (s).
 * Keep PULL_BEAT in Hero.tsx equal to PULL_DELAY + PULL_TIME.
 */
const PULL_DELAY = 0.7;
/** From rest to the stop, accelerating (s). */
const PULL_TIME = 0.4;
/** It hits the stop and bounces back a little: first rebound in radians, time between hits, decay per second. */
const BOUNCE = 0.16;
const BOUNCE_PERIOD = 0.3;
const BOUNCE_DECAY = 8;
/** After this long on the stop the lever is at rest (s). */
const SETTLE_TIME = 0.5;
/** Springing back up, with a small overshoot past the rest angle (s). */
const RELEASE_TIME = 0.7;
const RELEASE_OVERSHOOT = 1.4;

/** Arm angle `t` seconds after a pull that waits `delay` seconds started. */
function pullAngleAt(t: number, delay: number): number {
  if (t <= delay) return REST_ANGLE;
  const pull = (t - delay) / PULL_TIME;
  if (pull < 1) return REST_ANGLE + (PULLED_ANGLE - REST_ANGLE) * pull ** 2.2;
  const onStop = t - delay - PULL_TIME;
  if (onStop >= SETTLE_TIME) return PULLED_ANGLE;
  const rebound = Math.abs(Math.sin((Math.PI * onStop) / BOUNCE_PERIOD)) * Math.exp(-BOUNCE_DECAY * onStop);
  return PULLED_ANGLE - BOUNCE * rebound;
}

/** Arm angle `t` seconds after the release started (ease-out with a slight overshoot). */
function releaseAngleAt(t: number): number {
  const p = Math.min(t / RELEASE_TIME, 1) - 1;
  const eased = 1 + (RELEASE_OVERSHOOT + 1) * p ** 3 + RELEASE_OVERSHOOT * p ** 2;
  return PULLED_ANGLE + (REST_ANGLE - PULLED_ANGLE) * eased;
}

/** What the arm is doing: still (up or down), or moving since `start` (stage seconds). */
type Motion =
  | { kind: 'still'; down: boolean }
  | { kind: 'pull'; start: number; delay: number; stopReported: boolean }
  | { kind: 'release'; start: number };

/**
 * Builds the lever of the hero inside `host`, seen front-on, with its arm up. `pull()` pulls
 * it down and `release()` lets it spring back up, as often as wanted. The render loop only
 * runs while it moves. Rejects if WebGL is unavailable or the signal aborts; whatever was created
 * until then is disposed.
 */
export async function createLeverScene(
  host: HTMLElement,
  options: LeverSceneOptions,
): Promise<LeverSceneController> {
  const { accent, background, signal, freezeAt } = options;
  const abortError = () => new DOMException('Hero lever aborted', 'AbortError');
  if (signal?.aborted) throw abortError();

  let disposed = false;
  let motion: Motion = { kind: 'still', down: false };
  let lastElapsed = 0;
  let materials: Materials | null = null;
  let environment: Environment | null = null;
  let lever: FrontLever | null = null;

  const stage = createStage(host, {
    reducedMotion: false,
    allowSoftware: options.allowSoftware,
    fov: CAMERA_FOV,
    cameraDistance: CAMERA_DISTANCE,
    onFrame: ({ elapsed }) => pose(elapsed),
    onContextRestored() {
      // The prefiltered environment lives in a render target, which a lost context takes with it.
      environment?.dispose();
      environment = createEnvironment(stage.renderer, { accent, background });
      stage.scene.environment = environment.texture;
    },
  });

  /** Ends a movement: the loop stops (deferred, as this runs inside a frame) and the host hears of it. */
  function rest(down: boolean, report?: () => void): void {
    motion = { kind: 'still', down };
    queueMicrotask(() => {
      if (disposed) return;
      stage.setIdle(true);
      report?.();
    });
  }

  function pose(elapsed: number): void {
    lastElapsed = elapsed;
    if (motion.kind === 'still') {
      lever?.setAngle(motion.down ? PULLED_ANGLE : REST_ANGLE);
      return;
    }
    const t = freezeAt ?? elapsed - motion.start;
    if (motion.kind === 'release') {
      lever?.setAngle(releaseAngleAt(t));
      if (t >= RELEASE_TIME && freezeAt === undefined) rest(false, options.onReleased);
      return;
    }
    lever?.setAngle(pullAngleAt(t, motion.delay));
    if (!motion.stopReported && t >= motion.delay + PULL_TIME) {
      motion.stopReported = true;
      options.onStop?.();
    }
    if (t >= motion.delay + PULL_TIME + SETTLE_TIME && freezeAt === undefined) rest(true, options.onSettled);
  }

  /** Starts a movement from the current stage time and runs the loop until it ends. */
  function move(next: Motion): void {
    motion = next;
    stage.setIdle(false);
    stage.start();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    signal?.removeEventListener('abort', dispose);
    stage.scene.clear();
    stage.scene.environment = null;
    lever?.dispose();
    materials?.dispose();
    environment?.dispose();
    stage.dispose();
  }

  // From here on the stage exists: any failure must dispose it (canvas, context, observers).
  try {
    signal?.addEventListener('abort', dispose, { once: true });

    materials = createMaterials({ accent, clearcoat: true });
    environment = createEnvironment(stage.renderer, { accent, background });
    stage.scene.environment = environment.texture;
    lever = createFrontLever(materials);
    const key = new DirectionalLight(0xffffff, 1.4);
    key.position.set(-3, 5, 6);
    stage.scene.add(lever.object, key, new AmbientLight(0xffffff, 0.25));

    pose(0);
    // Compile every shader before the first visible frame, without blocking the main thread.
    await stage.renderer.compileAsync(stage.scene, stage.camera);
    if (disposed || signal?.aborted) throw abortError();
    // Draw once so the buffers are uploaded too; the host is still unseen.
    stage.renderer.render(stage.scene, stage.camera);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    pull({ immediate = false } = {}) {
      if (disposed || motion.kind !== 'still' || motion.down) return;
      move({ kind: 'pull', start: lastElapsed, delay: immediate ? 0 : PULL_DELAY, stopReported: false });
    },
    release() {
      if (disposed || motion.kind !== 'still' || !motion.down) return;
      move({ kind: 'release', start: lastElapsed });
    },
    show() {
      if (disposed) return;
      stage.setIdle(true);
      stage.start();
    },
    dispose,
  };
}
