import { useId, useRef } from 'react';
import { Wordmark } from '../../components/brand/Wordmark';
import { Container } from '../../components/layout/Container';
import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { ScreenFrame } from '../../components/ui/ScreenFrame';
import type { CaseHighlight as CaseHighlightEntry, CaseMedia } from '../../content/caseHighlights';
import { partners } from '../../content/partners';
import { useRevealOnce } from '../../hooks/useRevealOnce';
import { cx } from '../../lib/cx';
import type { CSSVariables } from '../../lib/cssVars';
import styles from './CaseHighlight.module.css';

/** Eyebrow logos are this share of their banner height (`displayHeight` in partners.ts). */
const LOGO_SCALE = 0.6;

export interface CaseHighlightProps {
  entry: CaseHighlightEntry;
  /** Media on the left and text on the right on wide screens (alternate per section). */
  flipped?: boolean;
}

/**
 * One portfolio item in more detail: eyebrow (logo + client), title, summary and a few
 * facts on one side, the work itself on the other (phones playing its recordings, or a
 * wide screen for landscape work). Stacked on narrow screens. Text and media fade up the
 * first time the section scrolls into view; under reduced motion they are simply there.
 */
export function CaseHighlight({ entry, flipped = false }: CaseHighlightProps) {
  const titleId = useId();
  const innerRef = useRef<HTMLDivElement>(null);
  const revealed = useRevealOnce(innerRef);
  const logo = entry.partner ? partners.find((partner) => partner.name === entry.partner) : undefined;
  const landscape = entry.media.kind === 'landscape';

  return (
    <section id={entry.id} className={styles.caseHighlight} aria-labelledby={titleId}>
      <Container>
        <div
          ref={innerRef}
          className={cx(
            styles.inner,
            flipped && styles.flipped,
            landscape && styles.landscape,
            revealed && styles.revealed,
          )}
        >
          <div className={styles.copy}>
            <div className={styles.eyebrow}>
              {logo ? (
                <img
                  className={styles.logo}
                  src={logo.src}
                  width={logo.width}
                  height={logo.height}
                  style={{ '--logo-height': `${logo.displayHeight * LOGO_SCALE}px` } as CSSVariables}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <Wordmark href={null} />
              )}
              <span className={styles.divider} aria-hidden="true" />
              <p className={cx('t-label', styles.client)}>{entry.eyebrow}</p>
            </div>

            <h2 id={titleId} className={cx('t-h1', styles.title)}>
              {entry.title}
            </h2>
            <p className={cx('t-body-l', styles.summary)}>{entry.summary}</p>

            <dl className={styles.facts}>
              {entry.facts.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt className={cx('t-label', styles.factLabel)}>{fact.label}</dt>
                  <dd className={styles.factValue}>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className={styles.media}>
            <CaseHighlightMedia media={entry.media} />
          </div>
        </div>
      </Container>
    </section>
  );
}

function CaseHighlightMedia({ media }: { media: CaseMedia }) {
  if (media.kind === 'landscape') {
    return (
      <ScreenFrame
        className={styles.screen}
        clip={media.clip}
        placeholder={
          <span className={styles.comingSoon}>
            <span className={styles.comingSoonPixel} aria-hidden="true" />
            <span className="t-label">{media.placeholder}</span>
          </span>
        }
      />
    );
  }

  return (
    <div className={cx(styles.phones, media.useCases.length > 1 && styles.pair)}>
      {media.useCases.map((useCase) => (
        <figure key={useCase.slug} className={styles.phoneFigure}>
          <PhoneScreen clip={useCase.clip} />
          <figcaption className={cx('t-label', styles.phoneCaption)}>{useCase.title}</figcaption>
        </figure>
      ))}
    </div>
  );
}
