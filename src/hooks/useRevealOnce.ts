import { useEffect, useState, type RefObject } from 'react';

export interface UseRevealOnceOptions {
  /** CSS margin around the viewport box. Default: the bottom 15% does not count yet. */
  rootMargin?: string;
  /** Fraction of the element that must be visible, 0–1. Default 0. */
  threshold?: number;
}

/**
 * Turns true the first time the referenced element scrolls into view, and stays true.
 * Use it to start an entrance animation once. Where IntersectionObserver is unavailable
 * it is true from the start, so content is never left hidden.
 *
 * Reduced motion is the stylesheet's job: hide content before the reveal only under
 * `prefers-reduced-motion: no-preference`.
 */
export function useRevealOnce(
  ref: RefObject<Element | null>,
  { rootMargin = '0px 0px -15% 0px', threshold = 0 }: UseRevealOnceOptions = {},
): boolean {
  const [revealed, setRevealed] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const element = ref.current;
    if (revealed || !element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [ref, rootMargin, threshold, revealed]);

  return revealed;
}
