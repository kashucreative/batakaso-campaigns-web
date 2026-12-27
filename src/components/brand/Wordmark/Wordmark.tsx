import { cx } from '../../../lib/cx';
import styles from './Wordmark.module.css';

export interface WordmarkProps {
  className?: string;
  /** Where it links (default: the home page). `null` renders the plain mark, not a link. */
  href?: string | null;
}

/** Text wordmark with a lime "pixel". Placeholder until the final logo exists. */
export function Wordmark({ className, href = '/' }: WordmarkProps) {
  const content = (
    <>
      batakaso
      <span className={styles.pixel} aria-hidden="true" />
    </>
  );
  return href === null ? (
    <span className={cx(styles.wordmark, className)}>{content}</span>
  ) : (
    <a href={href} className={cx(styles.wordmark, className)}>
      {content}
    </a>
  );
}
