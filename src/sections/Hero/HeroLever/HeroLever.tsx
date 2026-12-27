import { useEffect, useRef, useState, type PointerEvent } from 'react';
import leverRest from '../../../assets/hero/lever-rest.webp';
import { cx } from '../../../lib/cx';
import { readCssVar } from '../../../lib/readCssVar';
// Type-only: three.js must stay out of the eager chunks, so the module itself is imported dynamically.
import type { LeverSceneController } from './createLeverScene';
import styles from './HeroLever.module.css';

/**
 * `hold`: load the 3D lever and wait, unseen. `pull`: show it and pull it (or, without 3D,
 * show the picture of the lever at rest). `static`: no entrance pull; the 3D lever up and
 * still if it is ready (the picture under reduced motion or without it).
 * The first mode other than `hold` decides; later changes are ignored. A 3D lever that is
 * still loading then keeps loading and replaces the picture when it arrives.
 */
export type HeroLeverMode = 'hold' | 'pull' | 'static';

export interface HeroLeverProps {
  mode: HeroLeverMode;
  /**
   * The headline has landed. A pulled 3D lever then springs back up and can be pulled again
   * by the visitor (click, drag down, or Enter/Space); each pull reports `onPulled`.
   */
  ready: boolean;
  /**
   * Pulls the lever without the visitor: each increase asks for one pull, which happens as
   * soon as the lever is pullable (up, still, and `ready`). Reported as a re-roll.
   */
  pullRequest?: number;
  /** Places and sizes the lever's box. A box that is not displayed loads nothing. */
  className?: string;
  /**
   * The pulled lever hit its stop: the reels may start. Only reported by the 3D lever.
   * `reroll` tells a later pull (the visitor's, or one asked for by `pullRequest`) from the
   * entrance's own pull, whose stop can arrive late (its clock pauses while the tab is hidden
   * or the hero is off screen).
   */
  onPulled(reroll: boolean): void;
  /**
   * There is no 3D lever to pull (not displayed, Save-Data, no WebGL, a failed chunk, not ready
   * in time, or no entrance): the box shows the picture, or nothing.
   */
  onUnavailable(): void;
  /**
   * A 3D lever that was not ready in time has arrived after all: it replaces the picture and
   * can be pulled from now on.
   */
  onAvailable?(): void;
}

/** What the box shows: nothing yet, the live 3D lever, or the picture. */
type Kind = 'none' | 'live' | 'image';
/** Where the live lever is: moving, down and still, or up and still (pullable once the entrance is over). */
type Position = 'moving' | 'down' | 'up';

/** A drag that travels this far down pulls the lever (CSS px). */
const DRAG_TO_PULL = 16;

function prefersSavingData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

/** Development only: `?leverAt=<ms>` freezes the pull at that instant, to capture a frame. */
function frozenPullTime(): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  const value = new URLSearchParams(window.location.search).get('leverAt');
  const ms = value === null ? Number.NaN : Number(value);
  return Number.isFinite(ms) ? Math.max(0, ms) / 1000 : undefined;
}

/**
 * The slot-machine lever beside the headline. The 3D lever is pulled once as part of the
 * entrance; after that it springs back up whenever the headline has landed and becomes a
 * button that pulls it again. Its render loop only runs while it moves. Without 3D (or
 * without motion) the box shows a decorative picture of the same lever at rest.
 */
/** Reduced motion at this moment: the picture then stays (there is nothing to pull). */
function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HeroLever({
  mode,
  ready,
  pullRequest = 0,
  className,
  onPulled,
  onUnavailable,
  onAvailable,
}: HeroLeverProps) {
  const glRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<LeverSceneController | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const dragRef = useRef<{ pointerId: number; startY: number } | null>(null);
  const rerollRef = useRef(false);
  // The last pull request already served; requests made before mount are not pulls.
  const servedRequestRef = useRef(pullRequest);
  const modeRef = useRef(mode);
  const callbacksRef = useRef({ onPulled, onUnavailable, onAvailable });
  const [kind, setKind] = useState<Kind>('none');
  const [position, setPosition] = useState<Position>('up');
  // The 3D lever is built and up (it may arrive after the entrance gave up on it).
  const [sceneLoaded, setSceneLoaded] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onPulled, onUnavailable, onAvailable };
    modeRef.current = mode;
  });

  useEffect(() => {
    const host = glRef.current;
    if (!host || modeRef.current !== 'hold') return;

    const accent = readCssVar('--color-accent');
    const background = readCssVar('--color-bg');
    // `offsetParent` is null while the box is not displayed (narrow screens hide the lever).
    if (host.offsetParent === null || prefersSavingData() || !accent || !background) {
      callbacksRef.current.onUnavailable();
      return;
    }

    const abort = new AbortController();
    abortRef.current = abort;

    const load = async () => {
      try {
        const { createLeverScene } = await import('./createLeverScene');
        if (abort.signal.aborted) return;
        const controller = await createLeverScene(host, {
          accent,
          background,
          // Software WebGL is accepted for the lever (not for the logo burst): a small canvas that
          // only draws while it moves. Without it, a browser without GPU acceleration (Edge with
          // "Use graphics acceleration" off, a blocklisted GPU: the "Microsoft Basic Render
          // Driver") got the still picture, which cannot be pulled (owner, 2026-12-22).
          allowSoftware: true,
          signal: abort.signal,
          freezeAt: frozenPullTime(),
          onStop: () => callbacksRef.current.onPulled(rerollRef.current),
          onSettled: () => setPosition('down'),
          onReleased: () => setPosition('up'),
        });
        if (abort.signal.aborted) {
          controller.dispose();
          return;
        }
        controllerRef.current = controller;
        setSceneLoaded(true);
      } catch (error) {
        if (abort.signal.aborted) return;
        if (import.meta.env.DEV) console.warn('[HeroLever] no 3D lever:', String(error));
        callbacksRef.current.onUnavailable();
      }
    };
    void load();

    return () => {
      abort.abort();
      abortRef.current = null;
      controllerRef.current = null;
    };
  }, []);

  // The entrance decides what the box shows.
  useEffect(() => {
    if (mode === 'hold' || kind !== 'none') return;
    const controller = controllerRef.current;
    if (mode === 'pull' && controller) {
      setKind('live');
      setPosition('moving');
      controller.pull();
      return;
    }
    // No entrance pull (the headline came without the cue), but the 3D lever is here: shown
    // up and still, pullable once the headline has landed.
    if (mode === 'static' && controller && !prefersReducedMotion()) {
      setKind('live');
      setPosition('up');
      controller.show();
      return;
    }
    // No entrance, or no 3D lever by now: the picture for the moment. A scene that is still
    // loading keeps loading; when it arrives it takes over (below).
    setKind('image');
    callbacksRef.current.onUnavailable();
  }, [mode, kind]);

  // A late 3D lever replaces the picture, up and pullable (unless motion is reduced, where the
  // picture stays; it is not checked again if that setting changes later).
  useEffect(() => {
    const controller = controllerRef.current;
    if (kind !== 'image' || !sceneLoaded || !controller || prefersReducedMotion()) return;
    setPosition('up');
    setKind('live');
    // Its frame is drawn now (a resize since it was built may have cleared the canvas).
    controller.show();
    callbacksRef.current.onAvailable?.();
  }, [kind, sceneLoaded]);

  // Once the headline has landed, a lever that is down springs back up.
  useEffect(() => {
    if (!ready || kind !== 'live' || position !== 'down') return;
    setPosition('moving');
    controllerRef.current?.release();
  }, [ready, kind, position]);

  const pullable = kind === 'live' && ready && position === 'up';

  const pull = () => {
    if (!pullable) return;
    dragRef.current = null;
    rerollRef.current = true;
    setPosition('moving');
    controllerRef.current?.pull({ immediate: true });
  };

  // A requested pull is served once. One that comes while the lever is already moving (the
  // visitor just pulled it) is dropped: that pull counts. A lever whose box is not displayed
  // (the screen turned narrow) cannot move, so the request is reported as pulled at once.
  useEffect(() => {
    if (pullRequest <= servedRequestRef.current) return;
    if (kind === 'live' && position === 'moving') {
      servedRequestRef.current = pullRequest;
      return;
    }
    if (!pullable) return;
    servedRequestRef.current = pullRequest;
    if (glRef.current?.offsetParent === null) {
      callbacksRef.current.onPulled(true);
      return;
    }
    pull();
  });

  // A drag only counts while the primary button is held; the pointer is captured, so
  // releasing it outside the lever still ends the drag.
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pullable || !event.isPrimary || event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) === 0) {
      dragRef.current = null;
      return;
    }
    if (event.clientY - drag.startY >= DRAG_TO_PULL) pull();
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  // The box keeps one structure throughout (the WebGL canvas lives inside it). While the 3D
  // lever is shown, a button covers it: inert (aria-disabled, so focus stays) while it moves
  // or the headline rolls.
  return (
    <div className={cx(styles.lever, kind !== 'none' && styles.shown, className)}>
      <div ref={glRef} className={styles.layer} aria-hidden="true" />
      {kind === 'image' && (
        <img className={styles.layer} src={leverRest} alt="" width={240} height={840} decoding="async" />
      )}
      {kind === 'live' && (
        <button
          type="button"
          className={cx(styles.layer, styles.hit, pullable && styles.pullable)}
          aria-disabled={!pullable}
          aria-label="Pull the lever to spin again"
          onClick={pull}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        />
      )}
    </div>
  );
}
