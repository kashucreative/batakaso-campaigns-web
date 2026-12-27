import { useEffect, useRef, useState } from 'react';

/**
 * A number that counts to `target` (requestAnimationFrame, ease-out) from where it was, starting
 * from `from` on mount; `instant` (reduced motion) shows the target at once.
 */
export function useCountUp(target: number, { from = 0, duration = 900, delay = 0, instant = false } = {}): number {
  const [shown, setShown] = useState(instant ? target : from);
  const shownRef = useRef(shown);

  useEffect(() => {
    if (instant) {
      shownRef.current = target;
      setShown(target);
      return;
    }
    const start = shownRef.current;
    if (start === target) return;
    let frame = 0;
    let begin = 0;
    const step = (now: number) => {
      begin ||= now;
      const t = Math.min(1, Math.max(0, (now - begin - delay) / duration));
      const eased = 1 - (1 - t) ** 3;
      const value = Math.round(start + (target - start) * eased);
      shownRef.current = value;
      setShown(value);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, delay, instant]);

  return shown;
}
