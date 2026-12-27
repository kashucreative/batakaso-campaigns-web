import { useEffect, useRef, useState, type RefObject } from 'react';
import { partners } from '../../../content/partners';
import { cx } from '../../../lib/cx';
import { readCssVar } from '../../../lib/readCssVar';
// Type-only: three.js must stay out of the eager chunks, so the module itself is imported dynamically.
import type { HeroSceneController, KeepOutRect, LandingMeasure, LandingSlot } from './createHeroScene';
import type { HeroComposition } from './targets';
import styles from './HeroScene.module.css';

/**
 * `hold`: load and wait, unseen. `burst`: play the entrance. `leave`: fade out while the
 * page's own logos fade in. `off`: there is no 3D layer (any more); the scene is torn down.
 */
export type HeroSceneMode = 'hold' | 'burst' | 'leave' | 'off';

/** Development only: a part of the page the logos must stay clear of at the top of the pop. */
export interface KeepOutElement {
  label: string;
  element: Element | null;
}

export interface HeroSceneProps {
  mode: HeroSceneMode;
  /** Which composition to fly. Default `partners`. */
  composition?: HeroComposition;
  /**
   * Root element of the partner banner's `LogoMarquee` showing `partners`, mounted and held at
   * its start position: a logo lands on its partner's logo in the row (target id: the name).
   */
  rowRef: RefObject<HTMLElement | null>;
  /**
   * Further landing targets, one logo `img` per target id (see targets.ts), for example the
   * client logos in the fan's caption bubbles. A target that is not on screen is skipped,
   * and its logo lands in the row instead.
   */
  targetsRef?: RefObject<ReadonlyMap<string, HTMLImageElement>>;
  /** Development only: what the logos must stay clear of (checked for the mockups composition). */
  keepOut?(): readonly KeepOutElement[];
  /** Places the layer (default: fills its positioned parent, behind nothing in particular). */
  className?: string;
  /** The scene is loaded, compiled and waiting for `mode` to leave `hold`. */
  onReady(): void;
  /** The logos are leaving for their targets: the cue for the lever and the headline. */
  onSettle(): void;
  /** Every logo lies on its target: the page's own logos may take over. */
  onLanded(): void;
  /** There will be no 3D layer (Save-Data, no WebGL, software rendering or a failed chunk). */
  onUnavailable(): void;
}

/** `LogoMarquee` fades its logos out over this share of its width at both ends (its mask). */
const ROW_EDGE_FADE = 0.12;
/** The hand-off waits at most this long for the target images to be ready to paint (ms). */
const ROW_DECODE_LIMIT = 400;

function prefersSavingData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}

/** Development only: `?webgl=force` accepts software rendering, so headless browsers can draw the scene. */
function allowsSoftwareRendering(): boolean {
  return (
    import.meta.env.DEV && new URLSearchParams(window.location.search).get('webgl') === 'force'
  );
}

/** Development only: `?burstAt=<ms>` freezes the entrance at that instant, to capture a frame. */
function frozenBurstTime(): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  const value = new URLSearchParams(window.location.search).get('burstAt');
  const ms = value === null ? Number.NaN : Number(value);
  return Number.isFinite(ms) ? Math.max(0, ms) / 1000 : undefined;
}

/**
 * Where the landing targets are right now, relative to the scene's host: the banner row's
 * logos and the further targets that are on screen. Everything this module knows about the
 * markup of `LogoMarquee` is here: the first child of its root is the list of logos, one
 * `img` per logo, in the order of `partners`.
 */
function measureTargets(
  host: HTMLElement,
  row: HTMLElement | null,
  targets: ReadonlyMap<string, HTMLImageElement> | null | undefined,
): LandingMeasure | null {
  const origin = host.getBoundingClientRect();
  const slots = new Map<string, LandingSlot>();
  const slotOf = (image: Element, fade: LandingSlot['fade']): LandingSlot | null => {
    const box = image.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) return null;
    const opacity = Number.parseFloat(getComputedStyle(image).opacity);
    return {
      x: box.left + box.width / 2 - origin.left,
      y: box.top + box.height / 2 - origin.top,
      height: box.height,
      opacity: Number.isFinite(opacity) ? opacity : 1,
      fade,
    };
  };

  if (row) {
    const bounds = row.getBoundingClientRect();
    const fade = {
      left: bounds.left - origin.left,
      right: bounds.right - origin.left,
      width: bounds.width * ROW_EDGE_FADE,
    };
    rowImages(row).forEach((image, index) => {
      const name = partners[index]?.name;
      const slot = slotOf(image, fade);
      if (name && slot) slots.set(name, slot);
    });
  }
  for (const [id, image] of targets ?? []) {
    const slot = isOnScreen(image, host) ? slotOf(image, null) : null;
    if (slot) slots.set(id, slot);
  }
  return slots.size > 0 ? { width: origin.width, height: origin.height, slots } : null;
}

const rowImages = (row: HTMLElement | null) =>
  Array.from(row?.firstElementChild?.querySelectorAll('img') ?? []);

/**
 * Whether an element is visible across its whole width: inside the viewport and not cut off
 * by a parent that clips sideways (the fan scrolls sideways on phones). Only the width
 * counts: the hero may be taller than the screen, and the scene covers all of it.
 */
function isOnScreen(element: Element, host: HTMLElement): boolean {
  const box = element.getBoundingClientRect();
  if (box.left < 0 || box.right > document.documentElement.clientWidth) return false;
  for (let parent = element.parentElement; parent && !parent.contains(host); parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowX === 'visible') continue;
    const clip = parent.getBoundingClientRect();
    if (box.left < clip.left - 0.5 || box.right > clip.right + 0.5) return false;
  }
  return true;
}

/** Development only: the parts of the page to keep clear, relative to the scene's host. */
function measureKeepOut(host: HTMLElement, parts: readonly KeepOutElement[]): KeepOutRect[] {
  const origin = host.getBoundingClientRect();
  return parts.flatMap(({ label, element }) => {
    const box = element?.getBoundingClientRect();
    if (!box || box.width <= 0 || box.height <= 0) return [];
    return [
      {
        label,
        left: box.left - origin.left,
        top: box.top - origin.top,
        right: box.right - origin.left,
        bottom: box.bottom - origin.top,
      },
    ];
  });
}

/**
 * Host for the lazy-loaded WebGL layer of the hero. It starts loading on
 * mount, because the scene is the entrance. The hero is complete without it: on any
 * failure the host stays empty and reports `onUnavailable`. The scene only exists for the
 * entrance; once the mode is `off` it is disposed and its WebGL context released.
 */
export function HeroScene({
  mode,
  composition = 'partners',
  rowRef,
  targetsRef,
  keepOut,
  className,
  onReady,
  onSettle,
  onLanded,
  onUnavailable,
}: HeroSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<HeroSceneController | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const modeRef = useRef(mode);
  const callbacksRef = useRef({ onReady, onSettle, onLanded, onUnavailable, keepOut });
  const compositionRef = useRef(composition);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onReady, onSettle, onLanded, onUnavailable, keepOut };
    modeRef.current = mode;
  });

  useEffect(() => {
    const host = hostRef.current;
    // Nothing to load when the entrance is already over (reduced motion).
    if (!host || modeRef.current === 'off') return;

    const accent = readCssVar('--color-accent');
    if (prefersSavingData() || !accent) {
      callbacksRef.current.onUnavailable();
      return;
    }

    const abort = new AbortController();
    abortRef.current = abort;

    // The target images load lazily and decode off the main thread. Ask for them now, so they
    // can be painted the moment they take over from the flying logos.
    const images = [...rowImages(rowRef.current), ...(targetsRef?.current?.values() ?? [])];
    const rowDecoded = Promise.allSettled(images.map((image) => image.decode()));
    const handOver = () => {
      const limit = new Promise((resolve) => window.setTimeout(resolve, ROW_DECODE_LIMIT));
      void Promise.race([rowDecoded, limit]).then(() => {
        if (!abort.signal.aborted) callbacksRef.current.onLanded();
      });
    };

    const load = async () => {
      try {
        const { createHeroScene } = await import('./createHeroScene');
        if (abort.signal.aborted) return;
        const controller = await createHeroScene(host, {
          accent,
          composition: compositionRef.current,
          measureTargets: () => measureTargets(host, rowRef.current, targetsRef?.current),
          measureKeepOut: () => measureKeepOut(host, callbacksRef.current.keepOut?.() ?? []),
          allowSoftware: allowsSoftwareRendering(),
          signal: abort.signal,
          freezeAt: frozenBurstTime(),
          onSettle: () => callbacksRef.current.onSettle(),
          onLanded: handOver,
        });
        if (abort.signal.aborted) {
          controller.dispose();
          return;
        }
        controllerRef.current = controller;
        setReady(true);
        callbacksRef.current.onReady();
      } catch (error) {
        // No WebGL, a failed chunk or an aborted start: the hero works without the 3D layer.
        if (abort.signal.aborted) return;
        if (import.meta.env.DEV) console.warn('[HeroScene] no 3D layer:', String(error));
        callbacksRef.current.onUnavailable();
      }
    };
    void load();

    return () => {
      // Aborting disposes the scene, whether it is still starting or already running.
      abort.abort();
      abortRef.current = null;
      controllerRef.current = null;
      setReady(false);
    };
  }, [rowRef, targetsRef]);

  useEffect(() => {
    if (mode === 'off') {
      // The entrance is over (or will not happen): stop loading, or dispose what was loaded.
      abortRef.current?.abort();
      controllerRef.current = null;
    } else if (mode === 'burst' && ready) {
      controllerRef.current?.playBurst();
    }
  }, [mode, ready]);

  return (
    <div
      ref={hostRef}
      className={cx(
        styles.host,
        ready && mode === 'burst' && styles.shown,
        mode === 'leave' && styles.leaving,
        className,
      )}
    />
  );
}
