import { NeutralToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

export interface StageFrame {
  /** Seconds of animated time. Does not advance while the loop is paused. */
  elapsed: number;
  /** Seconds since the previous frame, clamped; 0 for on-demand renders. */
  delta: number;
  /** Eased pointer position, -1..1 with +x right and +y up. Stays 0 without a fine pointer. */
  pointerX: number;
  pointerY: number;
}

export interface StageSize {
  width: number;
  height: number;
  aspect: number;
}

export interface StageOptions {
  /** Render on demand only (first frame, resize, context restore) instead of running the loop. */
  reducedMotion: boolean;
  /** Accept software rendering (the hero lever always; the logo burst only in development, `?webgl=force`). */
  allowSoftware?: boolean;
  fov?: number;
  cameraDistance?: number;
  maxPixelRatio?: number;
  /** Called before every render; pose the scene here. */
  onFrame?(frame: StageFrame): void;
  onResize?(size: StageSize): void;
  /** Called once if the device turns out to be slow. The pixel ratio has already dropped to 1. */
  onDowngrade?(): void;
  /** Called after a lost context came back: recreate render-target content here. */
  onContextRestored?(): void;
}

export interface Stage {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  getSize(): StageSize;
  /** Half extents of the visible frustum at world depth `z` (camera resting on +z, looking at -z). */
  viewAt(z: number): { halfWidth: number; halfHeight: number };
  /** Allows rendering: starts the loop (or draws the single static frame under reduced motion). */
  start(): void;
  /** Draws one frame now. */
  render(): void;
  setReducedMotion(reducedMotion: boolean): void;
  /**
   * Stops the loop while nothing on stage moves (the last frame stays up and on-demand
   * renders still happen); `false` resumes it. Animated time does not advance while idle.
   */
  setIdle(idle: boolean): void;
  dispose(): void;
}

const MAX_DELTA = 1 / 20;
const POINTER_EASE = 3.2;
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
/** Performance probe: skip the shader warm-up, then average this many frames. */
const WARMUP_FRAMES = 12;
const SAMPLE_FRAMES = 60;
const SLOW_FRAME_MS = 22;

/**
 * A self-contained WebGL stage: renderer with its own canvas, camera, render loop and the
 * browser plumbing around them (resize, visibility, pointer, context loss, teardown).
 * It knows nothing about what is on stage; callers fill `scene` and pose it in `onFrame`.
 * Throws if a WebGL context cannot be created.
 */
export function createStage(host: HTMLElement, options: StageOptions): Stage {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';

  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: !options.allowSoftware,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = NeutralToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.maxPixelRatio ?? 1.5));

  const scene = new Scene();
  const cameraDistance = options.cameraDistance ?? 10;
  const camera = new PerspectiveCamera(options.fov ?? 30, 1, 1, cameraDistance + 30);
  camera.position.set(0, 0, cameraDistance);
  const tanHalfFov = Math.tan((camera.fov * Math.PI) / 360);

  let reducedMotion = options.reducedMotion;
  let started = false;
  let disposed = false;
  let running = false;
  let idle = false;
  let intersecting = true;
  let contextLost = false;
  let contextLosses = 0;
  let gaveUp = false;

  let lastTime = -1;
  let elapsed = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerTargetX = 0;
  let pointerTargetY = 0;

  let probeFrames = 0;
  let probeTotal = 0;
  let probeDone = false;

  const size: StageSize = { width: 1, height: 1, aspect: 1 };

  function applySize(): void {
    size.width = Math.max(1, host.clientWidth);
    size.height = Math.max(1, host.clientHeight);
    size.aspect = size.width / size.height;
    renderer.setSize(size.width, size.height, false);
    camera.aspect = size.aspect;
    camera.updateProjectionMatrix();
  }

  function drawFrame(delta: number): void {
    options.onFrame?.({
      elapsed,
      delta,
      pointerX: reducedMotion ? 0 : pointerX,
      pointerY: reducedMotion ? 0 : pointerY,
    });
    renderer.render(scene, camera);
  }

  function canDraw(): boolean {
    return started && !disposed && !contextLost && !gaveUp;
  }

  function render(): void {
    if (canDraw()) drawFrame(0);
  }

  function probe(frameMs: number): void {
    probeFrames += 1;
    if (probeFrames <= WARMUP_FRAMES) return;
    probeTotal += frameMs;
    if (probeFrames < WARMUP_FRAMES + SAMPLE_FRAMES) return;
    probeDone = true;
    if (probeTotal / SAMPLE_FRAMES <= SLOW_FRAME_MS) return;
    renderer.setPixelRatio(1);
    applySize();
    options.onDowngrade?.();
  }

  function tick(now: number): void {
    const frameMs = lastTime < 0 ? 0 : now - lastTime;
    lastTime = now;
    // Clamped, so a resume after a pause never makes the scene jump.
    const delta = Math.min(frameMs / 1000, MAX_DELTA);
    elapsed += delta;

    const ease = 1 - Math.exp(-delta * POINTER_EASE);
    pointerX += (pointerTargetX - pointerX) * ease;
    pointerY += (pointerTargetY - pointerY) * ease;

    if (!probeDone && frameMs > 0) probe(frameMs);
    drawFrame(delta);
  }

  /** The loop only runs while it can be seen and motion is allowed. */
  function syncLoop(): void {
    const shouldRun = canDraw() && !reducedMotion && !idle && intersecting && !document.hidden;
    if (shouldRun === running) return;
    running = shouldRun;
    lastTime = -1;
    renderer.setAnimationLoop(shouldRun ? tick : null);
  }

  const resizeObserver = new ResizeObserver(() => {
    applySize();
    options.onResize?.(size);
    // Resizing clears the drawing buffer, so redraw straight away.
    render();
  });

  const intersectionObserver = new IntersectionObserver((entries) => {
    intersecting = entries[entries.length - 1]?.isIntersecting ?? true;
    syncLoop();
  });

  const onVisibilityChange = () => syncLoop();

  const onPointerMove = (event: PointerEvent) => {
    pointerTargetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointerTargetY = 1 - (event.clientY / window.innerHeight) * 2;
  };
  const onPointerLeave = () => {
    pointerTargetX = 0;
    pointerTargetY = 0;
  };

  const finePointer = window.matchMedia(FINE_POINTER_QUERY);
  let pointerBound = false;
  function syncPointer(): void {
    const bind = finePointer.matches && !disposed;
    if (bind === pointerBound) return;
    pointerBound = bind;
    if (bind) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onPointerLeave);
    } else {
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      onPointerLeave();
    }
  }

  const onContextLost = (event: Event) => {
    contextLosses += 1;
    contextLost = true;
    if (contextLosses > 1) {
      // Lost twice: the device is struggling. Leave the page without the 3D layer.
      gaveUp = true;
      canvas.style.display = 'none';
    } else {
      event.preventDefault(); // allow the browser to restore the context
    }
    syncLoop();
  };

  const onContextRestored = () => {
    if (gaveUp || disposed) return;
    contextLost = false;
    options.onContextRestored?.();
    applySize();
    render();
    syncLoop();
  };

  applySize();
  host.appendChild(canvas);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  document.addEventListener('visibilitychange', onVisibilityChange);
  finePointer.addEventListener('change', syncPointer);
  syncPointer();
  resizeObserver.observe(host);
  intersectionObserver.observe(host);

  return {
    renderer,
    scene,
    camera,
    getSize: () => size,
    viewAt(z) {
      const halfHeight = tanHalfFov * (camera.position.z - z);
      return { halfWidth: halfHeight * size.aspect, halfHeight };
    },
    start() {
      if (started || disposed) return;
      started = true;
      render();
      syncLoop();
    },
    render,
    setReducedMotion(value) {
      if (value === reducedMotion) return;
      reducedMotion = value;
      syncLoop();
      if (value) render(); // settle into the static composition
    },
    setIdle(value) {
      if (value === idle || disposed) return;
      idle = value;
      syncLoop();
      if (value) render();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      finePointer.removeEventListener('change', syncPointer);
      syncPointer();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
