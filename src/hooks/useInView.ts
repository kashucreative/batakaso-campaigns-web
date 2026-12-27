import { useEffect, useState, type RefObject } from 'react';

export interface UseInViewOptions {
  /** CSS margin that grows (or, when negative, shrinks) the viewport box used for the test. Default `0px`. */
  rootMargin?: string;
  /** Fraction of the element that must be visible, 0–1. Default 0: any visible pixel counts. */
  threshold?: number;
}

/**
 * True while the referenced element intersects the viewport. Use it to pause work
 * (looping animations, render loops) that nobody can see.
 *
 * Starts as true and stays true where IntersectionObserver is unavailable, so
 * content is never left paused by mistake.
 */
export function useInView(
  ref: RefObject<Element | null>,
  { rootMargin = '0px', threshold = 0 }: UseInViewOptions = {},
): boolean {
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Only the most recent entry describes the current state.
        const latest = entries[entries.length - 1];
        if (latest) setInView(latest.isIntersecting);
      },
      { rootMargin, threshold },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [ref, rootMargin, threshold]);

  return inView;
}
