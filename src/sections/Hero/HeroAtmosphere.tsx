import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './HeroAtmosphere.module.css';

export interface HeroAtmosphereProps {
  /** `idle`: anticipation. `burst`: the central glow flashes. `lit`: it rests as a halo behind the headline. */
  light: 'idle' | 'burst' | 'lit';
  /** Pauses the looping layers (the hero is off screen). */
  paused: boolean;
  /**
   * Fades the whole background out towards the bottom edge, for a hero with more page under
   * it, so the lights do not end in a hard line where the next section starts.
   */
  fadeBottom?: boolean;
  /** The 3D layer; drawn above the lights. */
  children?: ReactNode;
}

/**
 * Background of the hero: a near-black stage under a green spotlight from the top centre, soft accent gradients, three slowly
 * drifting spotlights and a central glow. Gradients only: no blend modes, no filters, and
 * only transform and opacity are animated.
 */
export function HeroAtmosphere({ light, paused, fadeBottom = false, children }: HeroAtmosphereProps) {
  return (
    <div
      className={cx(styles.atmosphere, paused && styles.paused, fadeBottom && styles.fadeBottom)}
      data-light={light}
      aria-hidden="true"
    >
      <div className={styles.base} />
      <div className={cx(styles.spot, styles.spotLeft)} />
      <div className={cx(styles.spot, styles.spotRight)} />
      <div className={cx(styles.spot, styles.spotLow)} />
      <div className={styles.glow}>
        <div className={styles.glowCore} />
      </div>
      {children}
    </div>
  );
}
