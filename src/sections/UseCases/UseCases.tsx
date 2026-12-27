import { useId } from 'react';
import { Container } from '../../components/layout/Container';
import { cx } from '../../lib/cx';
import { UseCaseFan } from './UseCaseFan';
import styles from './UseCases.module.css';

/** "What we've built": the use cases as a fan of phones playing their screen recordings. */
export function UseCases() {
  const titleId = useId();

  return (
    <section className={styles.useCases} aria-labelledby={titleId}>
      <Container>
        <h2 id={titleId} className={cx('t-h2', styles.title)}>
          What we&apos;ve built
        </h2>
      </Container>

      <UseCaseFan />
    </section>
  );
}
