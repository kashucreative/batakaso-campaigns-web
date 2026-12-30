import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * - `waiting`: not played yet, or reset; show the start state (it is out of view).
 * - `playing`: the entrance runs.
 * - `done`: the final state, still.
 */
export type EntryState = 'waiting' | 'playing' | 'done';

export interface UseEntryReplayOptions {
  /** Never animate: always `done` (e.g. reduced motion, latched by the caller). */
  disabled?: boolean;
  /** Bottom share of the viewport that does not count yet for starting. Default 0.15. */
  startLine?: number;
  /**
   * Not yet: while true it stays `waiting` wherever the element is (something else has to end
   * first). Once released it starts by the usual rules, at once if the element is in view.
   */
  hold?: boolean;
}

/**
 * An entrance that plays each time its element is scrolled into from above:
 * - entering from above (scrolling down) plays it;
 * - leaving downward (scrolled back up until the element is wholly below the viewport)
 *   resets it to `waiting`, unseen, so the next entry from above plays it again;
 * - entering from below (scrolling up) shows the final state without playing.
 *
 * The caller reports the end of the entrance with `finish`. A scroll/resize check backs up the
 * observer, and runs once at mount (an element already above the viewport, e.g. after scroll
 * restoration, is done at once). Without IntersectionObserver it never resets.
 */
export function useEntryReplay(
  ref: RefObject<Element | null>,
  { disabled = false, startLine = 0.15, hold = false }: UseEntryReplayOptions = {},
): [EntryState, () => void] {
  const [state, setState] = useState<EntryState>('waiting');

  // Start: from above plays, from below (its top already above the viewport) is just done.
  useEffect(() => {
    const element = ref.current;
    if (disabled || hold || state !== 'waiting' || !element) return;

    const start = (top: number) => setState(top < 0 ? 'done' : 'playing');
    const check = () => {
      const rect = element.getBoundingClientRect();
      if (rect.bottom < 0) setState('done');
      else if (rect.top < window.innerHeight * (1 - startLine)) start(rect.top);
    };
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const latest = entries[entries.length - 1];
          if (latest?.isIntersecting) start(latest.boundingClientRect.top);
        },
        { rootMargin: `0px 0px -${startLine * 100}% 0px` },
      );
      observer.observe(element);
    }
    check();

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [ref, disabled, hold, state, startLine]);

  // Reset: once the element is wholly below the viewport again (the visitor scrolled back up).
  useEffect(() => {
    const element = ref.current;
    if (disabled || state === 'waiting' || !element || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (latest && !latest.isIntersecting && latest.boundingClientRect.top > 0) setState('waiting');
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, disabled, state]);

  const finish = useCallback(() => {
    setState((current) => (current === 'playing' ? 'done' : current));
  }, []);

  return [disabled ? 'done' : state, finish];
}
