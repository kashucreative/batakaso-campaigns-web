import { useEffect, type RefObject } from 'react';

/**
 * Plays the referenced (muted) video while at least `threshold` of it is on screen and
 * pauses it otherwise. Does nothing while `disabled` (e.g. under reduced motion, where the
 * caller shows a still instead). A refused autoplay (a power-saving mode, say) leaves the
 * poster up, which is fine. Pass the clip's `src`, so a new source on the same element
 * (which the browser pauses while it loads) is played again.
 */
export function usePlayWhileInView(
  videoRef: RefObject<HTMLVideoElement | null>,
  { threshold = 0.3, disabled = false, src }: { threshold?: number; disabled?: boolean; src?: string } = {},
): void {
  useEffect(() => {
    const video = videoRef.current;
    if (!video || disabled) return;
    if (typeof IntersectionObserver === 'undefined') {
      video.play().catch(() => undefined);
      return;
    }
    // A callback already queued when the effect is cleaned up must not play the video again.
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        const latest = entries[entries.length - 1];
        if (!active || !latest) return;
        if (latest.isIntersecting) video.play().catch(() => undefined);
        else video.pause();
      },
      { threshold },
    );
    observer.observe(video);
    return () => {
      active = false;
      observer.disconnect();
      video.pause();
    };
  }, [videoRef, threshold, disabled, src]);
}
