import { useRef, type RefObject } from 'react';
import { useInView } from '../../../hooks/useInView';
import { cx } from '../../../lib/cx';
import type { CSSVariables } from '../../../lib/cssVars';
import styles from './LogoMarquee.module.css';

export interface MarqueeLogo {
  /** Brand name; used as the image's alt text. */
  name: string;
  src: string;
  /** Pixel size of the image file. */
  width: number;
  height: number;
  /** Height on screen (px) at desktop size; scaled down on small screens. */
  displayHeight: number;
}

export interface LogoMarqueeProps {
  logos: readonly MarqueeLogo[];
  /** Seconds for one full loop. Defaults to 6s per logo. */
  duration?: number;
  className?: string;
  /**
   * Holds the row still. Paused from the first render, the row waits at its start position
   * and starts rolling from there once this turns false. Default false.
   */
  paused?: boolean;
  /**
   * Receives the root element. Its first child is the list of logos (one `img` per logo, in
   * the order of `logos`); the second child is the decorative duplicate.
   */
  rootRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Endless, slowly rolling row of logos. Pauses on mouse hover and while off
 * screen; under prefers-reduced-motion it becomes a static, wrapping row.
 */
export function LogoMarquee({
  logos,
  duration = logos.length * 6,
  className,
  paused = false,
  rootRef,
}: LogoMarqueeProps) {
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = rootRef ?? ownRef;
  const inView = useInView(ref);
  const style: CSSVariables = { '--marquee-duration': `${duration}s` };

  return (
    <div
      ref={ref}
      className={cx(styles.root, (!inView || paused) && styles.paused, className)}
      style={style}
    >
      <LogoGroup logos={logos} />
      {/* A second, identical group follows the first so the loop has no seam. */}
      <LogoGroup logos={logos} duplicate />
    </div>
  );
}

function LogoGroup({ logos, duplicate = false }: { logos: readonly MarqueeLogo[]; duplicate?: boolean }) {
  return (
    <ul className={styles.group} role="list" aria-hidden={duplicate || undefined}>
      {logos.map((logo) => {
        const style: CSSVariables = { '--logo-height': `${logo.displayHeight}px` };
        return (
          <li key={logo.name} className={styles.item} style={style}>
            <img
              className={styles.logo}
              src={logo.src}
              alt={duplicate ? '' : logo.name}
              width={logo.width}
              height={logo.height}
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </li>
        );
      })}
    </ul>
  );
}
