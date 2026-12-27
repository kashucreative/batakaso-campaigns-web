import { useRef, type CSSProperties, type ReactNode } from 'react';
import { usePlayWhileInView } from '../../../hooks/usePlayWhileInView';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { cx } from '../../../lib/cx';
import type { ScreenClip } from '../PhoneScreen';
import styles from './ScreenFrame.module.css';

export interface ScreenFrameProps {
  /** Landscape recording. Without one, the screen shows `placeholder`. */
  clip?: ScreenClip;
  /** Shown on the empty screen while there is no clip (e.g. a "coming soon" label). */
  placeholder?: ReactNode;
  className?: string;
}

/** Share of the frame that must be on screen for the recording to play. */
const PLAY_THRESHOLD = 0.3;

/**
 * A wide, frameless dark screen: PhoneScreen's bezel and shadow for landscape work (16:9
 * while empty, the clip's own ratio once it has one). A clip plays like PhoneScreen's:
 * muted, looping, only while on screen, and as a still under reduced motion.
 */
export function ScreenFrame({ clip, placeholder, className }: ScreenFrameProps) {
  const reducedMotion = usePrefersReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);

  usePlayWhileInView(videoRef, { threshold: PLAY_THRESHOLD, disabled: reducedMotion || !clip, src: clip?.src });

  const style = { '--screen-aspect': clip ? `${clip.width} / ${clip.height}` : '16 / 9' } as CSSProperties;

  if (!clip) {
    return (
      <div className={cx(styles.frame, className)} style={style}>
        <div className={cx(styles.screen, styles.empty)}>{placeholder}</div>
      </div>
    );
  }

  return (
    <div className={cx(styles.frame, className)} style={style} aria-hidden="true">
      {reducedMotion ? (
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
