import { cx } from '../../lib/cx';
import styles from './WithDot.module.css';

/**
 * A sentence whose full stop is the mint Batakaso dot (as in "Pick a box."), read as a plain ".".
 * `bounce` drops the dot in like a ball (not under reduced motion).
 */
export function WithDot({ text, bounce = false }: { text: string; bounce?: boolean }) {
  if (!text.endsWith('.')) return text;
  const words = text.slice(0, -1).split(' ');
  const last = words.pop() ?? '';
  return (
    <>
      {words.length > 0 && `${words.join(' ')} `}
      <span className={styles.end}>
        {last}
        <span className="visually-hidden">.</span>
        <span className={cx(styles.dot, bounce && styles.bounce)} aria-hidden="true" />
      </span>
    </>
  );
}
