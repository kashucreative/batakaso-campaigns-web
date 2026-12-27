import { useId, useRef, useState, type AnimationEvent, type CSSProperties } from 'react';
import { Container } from '../../components/layout/Container';
import { Button } from '../../components/ui/Button';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { loyaltyShowcase, type LoyaltyTileIcon } from '../../content/loyaltyShowcase';
import { useEntryReplay } from '../../hooks/useEntryReplay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import styles from './LoyaltyShowcase.module.css';

/** The entrance starts once the section's top is above this share of the viewport, from below. */
const START_LINE = 0.25;

/**
 * Loyalty and engagement, laid out like scratcher.io's "Customer loyalty" section (the
 * structure for now; the owner gives the details later): on a soft mint tint that fades in from
 * the white section above and out to white at its bottom (the PlayCta section follows). On the left a pill eyebrow,
 * a three-line title whose last words are a green-to-teal gradient, a paragraph and one button
 * (the shared booking link, `bookingHref` in `src/content/contact.ts`). On the right a white dotted card with our
 * own illustration: a browser window with a two-week check-in calendar (the streak's days
 * ticked off, today with a gift, the days to come numbered), a phone with a stamp card filling
 * up, and three pastel icon tiles around them (heart, bell, return).
 *
 * Entrance (replays like the other sections, useEntryReplay): the text line by line; the card
 * fades in, the window and the phone rise, the days tick in one by one, today's gift wiggles
 * once, the stamps fill, the tiles pop in (the last ends it); then the tiles float gently.
 * Reduced motion and print: static and complete.
 */
export function LoyaltyShowcase() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const lastTileRef = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means static from then on.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [entry, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: START_LINE });
  const { eyebrow, title, titleHighlight, summary, cta, calendar, stamps, tiles } = loyaltyShowcase;

  // The last tile pops in last: its animation ends the entrance.
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (entry === 'playing' && event.target === lastTileRef.current) finishEntry();
  };

  const order = (index: number) => ({ '--i': index }) as CSSProperties;
  const lines = [...title, titleHighlight];

  return (
    <section
      ref={sectionRef}
      id={loyaltyShowcase.id}
      className={cx(styles.showcase, entry !== 'done' && styles.motion, entry !== 'waiting' && styles.on)}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      <Container className={styles.inner}>
        <div className={styles.copy}>
          <p className={cx(styles.eyebrow, styles.fadeUp)} style={order(0)}>
            {eyebrow}
          </p>
          <h2 id={titleId} className={styles.title}>
            {lines.map((line, index) => (
              <span
                key={line}
                className={cx(styles.titleLine, styles.fadeUp)}
                style={order(1 + index)}
              >
                {index === lines.length - 1 ? (
                  <span className={cx('gradient-text', styles.titleHighlight)}>{line}</span>
                ) : (
                  line
                )}
                {index < lines.length - 1 && ' '}
              </span>
            ))}
          </h2>
          <p className={cx(styles.summary, styles.fadeUp)} style={order(1 + lines.length)}>
            {summary}
          </p>
          <div className={cx(styles.actions, styles.fadeUp)} style={order(2 + lines.length)}>
            <Button href={cta.href} size="lg" icon={<ArrowRightIcon />} className={styles.cta}>
              {cta.label}
            </Button>
          </div>
        </div>

        <div className={styles.card} aria-hidden="true">
          <div className={styles.art}>
            {/* A browser window with the check-in calendar. */}
            <div className={styles.browser}>
              <div className={styles.browserBar}>
                <span className={styles.browserDots}>
                  <span />
                  <span />
                  <span />
                </span>
                <span className={styles.browserAddress} />
              </div>
              <div className={styles.calHead}>
                <span className={styles.calTitle}>{calendar.title}</span>
                <span className={styles.streak}>
                  <ArtIcon icon="flame" />
                  {calendar.streak}
                </span>
              </div>
              <div className={styles.weekdays}>
                {calendar.weekdays.map((day, index) => (
                  <span key={index}>{day}</span>
                ))}
              </div>
              <div className={styles.days}>
                {Array.from({ length: calendar.days }, (_, index) => {
                  const state = index < calendar.checked ? 'done' : index === calendar.checked ? 'today' : 'later';
                  return (
                    <span key={index} className={cx(styles.day, styles[state])} style={order(index)}>
                      {state === 'done' && (
                        <svg className={styles.dayCheck} viewBox="0 0 20 20" focusable="false">
                          <path d="M5 10.5l3.5 3.5L15 7" pathLength={1} />
                        </svg>
                      )}
                      {state === 'today' && (
                        <span className={styles.gift}>
                          <ArtIcon icon="gift" />
                        </span>
                      )}
                      {state === 'later' && index + 1}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* A phone with the stamp card filling up. */}
            <div className={styles.phone}>
              <span className={styles.phoneNotch} />
              <div className={styles.phoneHero}>
                <ArtIcon icon="star" />
              </div>
              <span className={styles.stampTitle}>{stamps.title}</span>
              <div className={styles.stamps}>
                {Array.from({ length: stamps.total }, (_, index) => (
                  <span
                    key={index}
                    className={cx(styles.stamp, index < stamps.filled && styles.stampFilled)}
                    style={order(index)}
                  >
                    {index < stamps.filled && <ArtIcon icon="star" />}
                  </span>
                ))}
              </div>
              <span className={styles.stampProgress}>
                <span className={styles.stampBar} style={{ '--v': stamps.filled / stamps.total } as CSSProperties} />
              </span>
              <span className={styles.stampMeta}>
                <span>{stamps.progress}</span>
                <span>{stamps.reward}</span>
              </span>
              <span className={styles.phoneButton}>{stamps.button}</span>
            </div>

            {tiles.map((tile, index) => (
              <span
                key={tile.icon}
                ref={index === tiles.length - 1 ? lastTileRef : undefined}
                className={cx(styles.tile, styles[`tile${index}`], styles[tile.tone])}
                style={order(index)}
              >
                <span className={styles.tileFloat}>
                  <ArtIcon icon={tile.icon} />
                </span>
              </span>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

/** The illustration's simple icons (24 x 24, drawn in the current colour). */
function ArtIcon({ icon }: { icon: LoyaltyTileIcon | 'flame' | 'gift' | 'star' }) {
  return (
    <svg className={styles.icon} data-icon={icon} viewBox="0 0 24 24" focusable="false">
      {icon === 'heart' && (
        <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />
      )}
      {icon === 'bell' && (
        <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5l1.5-1.5ZM10 20.5h4M12 3.5v2" />
      )}
      {icon === 'return' && (
        <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4h-4" />
      )}
      {icon === 'flame' && (
        <path d="M12 21c3.6 0 6-2.4 6-5.6 0-3.9-3.3-5.6-4.2-9.4-2.2 1.4-3.3 3.6-3.1 6.1-1-.6-1.6-1.6-1.8-2.8C7.4 10.8 6 12.9 6 15.4 6 18.6 8.4 21 12 21Z" />
      )}
      {icon === 'gift' && (
        <>
          <rect x="3.5" y="9" width="17" height="11.5" rx="1.6" className={styles.giftBox} />
          <rect x="2.5" y="6.5" width="19" height="4" rx="1.2" className={styles.giftLid} />
          <path d="M12 6.5v14" className={styles.giftRibbon} />
          <path d="M12 6.5C10.5 3.5 7 3.4 7 5.2 7 6.4 9 6.5 12 6.5Zm0 0c1.5-3 5-3.1 5-1.3 0 1.2-2 1.3-5 1.3Z" className={styles.giftBow} />
        </>
      )}
      {icon === 'star' && (
        <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z" />
      )}
    </svg>
  );
}
