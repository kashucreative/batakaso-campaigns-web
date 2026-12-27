import { cx } from '../../../lib/cx';
import type { CSSVariables } from '../../../lib/cssVars';
import styles from './RollText.module.css';

export interface RollTextProps {
  text: string;
  className?: string;
}

/**
 * Hover "reel" for short labels: each letter has a duplicate stacked below and
 * both roll up one line, staggered left to right, when the closest
 * `[data-roll-trigger]` ancestor is hovered or keyboard-focused.
 * Screen readers get the plain label only.
 */
export function RollText({ text, className }: RollTextProps) {
  return (
    <span className={cx(styles.root, className)}>
      <span className="visually-hidden">{text}</span>
      <span className={styles.letters} aria-hidden="true">
        {Array.from(text).map((char, index) => {
          if (char === ' ') return <span key={index}> </span>;
          const style: CSSVariables = { '--roll-index': index };
          return (
            <span key={index} className={styles.letter} style={style}>
              <span className={styles.face}>{char}</span>
              <span className={styles.face}>{char}</span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
