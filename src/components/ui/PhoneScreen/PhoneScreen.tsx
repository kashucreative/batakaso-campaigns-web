import { useEffect, useRef, type CSSProperties } from 'react';
import { usePlayWhileInView } from '../../../hooks/usePlayWhileInView';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { cx } from '../../../lib/cx';
import styles from './PhoneScreen.module.css';

/**
 * A screen recording of the work: silent H.264 MP4 plus a still of an early frame. A game with
 * no recording yet has an empty `src`: its still is shown wherever the recording would play.
 */
export interface ScreenClip {
  src: string;
  poster: string;
  /** Pixel size of the recording; sets the screen's aspect ratio. */
  width: number;
  height: number;
}

export interface PhoneScreenProps {
  clip: ScreenClip;
  className?: string;
  /**
   * Keep the recording paused on its first frame (e.g. until an entrance shows the phone, and
   * again when it resets). Off by default: it plays whenever the phone is on screen.
   */
  hold?: boolean;
}

/** Share of the phone that must be on screen for the recording to play. */
const PLAY_THRESHOLD = 0.3;

/**
 * A frameless dark phone showing a screen recording. The recording loops, muted, while the
 * phone is on screen and pauses when it is not. Under reduced motion the screen shows the
 * still instead. Decorative: the caption around it names the work.
 */
export function PhoneScreen({ clip, className, hold = false }: PhoneScreenProps) {
  const reducedMotion = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);

  usePlayWhileInView(videoRef, { threshold: PLAY_THRESHOLD, disabled: reducedMotion || hold, src: clip.src });

  // Held: back to the start, so it plays from the beginning once released.
  useEffect(() => {
    const video = videoRef.current;
    if (hold && video && video.currentTime > 0) video.currentTime = 0;
  }, [hold]);

  const style = { '--screen-aspect': `${clip.width} / ${clip.height}` } as CSSProperties;

  return (
    <div className={cx(styles.phone, className)} style={style} aria-hidden="true">
      {reducedMotion || !clip.src ? (
        <img className={styles.screen} src={clip.poster} width={clip.width} height={clip.height} alt="" loading="lazy" decoding="async" />
      ) : (
        <video
          ref={videoRef}
          className={styles.screen}
          src={clip.src}
          poster={clip.poster}
          width={clip.width}
          height={clip.height}
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          disableRemotePlayback
          tabIndex={-1}
        />
      )}
    </div>
  );
}
