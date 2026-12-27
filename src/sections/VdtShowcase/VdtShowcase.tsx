import { useEffect, useId, useRef, useState, type AnimationEvent, type CSSProperties } from 'react';
import { Container } from '../../components/layout/Container';
import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { vdtShowcase, type VdtProp } from '../../content/vdtShowcase';
import { useEntryReplay } from '../../hooks/useEntryReplay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import styles from './VdtShowcase.module.css';

/** The entrance starts once the section's top is above this share of the viewport, from below. */
const START_LINE = 0.25;
/** When the phones have risen in far enough for their recordings to start (ms). */
const PHONES_IN_MS = 700;

/**
 * Not rendered on the home page `/` for now (the owner took it out; kept for later use).
 *
 * Van den Tweel's two campaigns, after the owner's draft, on white with soft mint glows: a
 * centred header (the store's logo | its name) and headline, then one row: Summer Pick'n Win's
 * text, its phone, the store's basket full of products (behind the phones, which cover its
 * sides), the Week Knallers phone and its text. Optional props can float around the row (none
 * now); those without an image are left out.
 *
 * The phones are the hero's (PhoneScreen with the hero's shadow), upright. Entrance (replays
 * like the other sections, useEntryReplay): the header and headline fade up, the phones rise
 * in (their recordings start then, and rewind on a reset), the props float in, and the basket
 * drops in last with a small bounce. Reduced motion and print: static and complete, the
 * phones showing their stills under reduced motion.
 */
export function VdtShowcase() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const basketRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means static from then on.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [entry, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: START_LINE });
  const { store, title, summary, logo, campaigns, basket, basketItems, props } = vdtShowcase;

  // The recordings wait (on their first frame) until the phones have risen in.
  const [phonesIn, setPhonesIn] = useState(false);
  useEffect(() => {
    if (entry !== 'playing') {
      setPhonesIn(entry === 'done');
      return;
    }
    const timeoutId = window.setTimeout(() => setPhonesIn(true), PHONES_IN_MS);
    return () => window.clearTimeout(timeoutId);
  }, [entry]);

  // The basket lands last: its drop ends the entrance.
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (entry === 'playing' && event.target === basketRef.current) finishEntry();
  };

  const order = (index: number) => ({ '--i': index }) as CSSProperties;
  const [left, right] = campaigns;

  return (
    <section
      ref={sectionRef}
      id={vdtShowcase.id}
      className={cx(styles.showcase, entry !== 'done' && styles.motion, entry !== 'waiting' && styles.on)}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      <Container className={styles.inner}>
        <header className={styles.header}>
          <p className={cx(styles.store, styles.fadeUp)} style={order(0)}>
            <img
              className={styles.logo}
              src={logo.src}
              width={logo.width}
              height={logo.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span className={styles.storeName}>{store}</span>
          </p>
          <h2 id={titleId} className={cx(styles.title, styles.fadeUp)} style={order(1)}>
            {title}
          </h2>
          <p className={cx('t-body-l', styles.summary, styles.fadeUp)} style={order(2)}>
            {summary}
          </p>
        </header>

        <div className={styles.row}>
          {props.map((prop, index) => (
            <Prop key={prop.id} prop={prop} index={index} />
          ))}

          {[left, right].map(
            (campaign, index) =>
              campaign && (
                <div
                  key={`text-${campaign.useCase.slug}`}
                  className={cx(styles.campaign, index === 0 ? styles.campaignLeft : styles.campaignRight)}
                  style={order(index)}
                >
                  <h3 className={styles.campaignName}>{campaign.name}</h3>
                  <p className={styles.campaignLine}>{campaign.line}</p>
                  <p className={styles.campaignBody}>{campaign.body}</p>
                </div>
              ),
          )}

          {[left, right].map(
            (campaign, index) =>
              campaign && (
                <div
                  key={`phone-${campaign.useCase.slug}`}
                  className={cx(styles.phone, index === 0 ? styles.phoneLeft : styles.phoneRight)}
                  style={order(index)}
                  aria-hidden="true"
                >
                  <PhoneScreen clip={campaign.useCase.clip} className={styles.phoneBody} hold={!phonesIn} />
                </div>
              ),
          )}

          {/* Behind the phones, which cover its sides. It is seen from a little above: its
              full image at the back, the products in it, the shade its front wall casts inside,
              then its front wall, rim and handles again (the same image, clipped) in front. */}
          <div ref={basketRef} className={styles.basket} aria-hidden="true">
            <img
              className={styles.basketImage}
              src={basket.src}
              width={basket.width}
              height={basket.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
            <div className={styles.basketItems}>
              {basketItems.map(
                (item) =>
                  item.src && (
                    <img
                      key={item.id}
                      className={styles.basketItem}
                      src={item.src}
                      width={item.imageWidth}
                      height={item.imageHeight}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      style={{
                        left: `${item.x}%`,
                        top: `${item.y}%`,
                        width: `${item.width}%`,
                        rotate: `${item.rotate ?? 0}deg`,
                        scale: item.flip ? '-1 1' : undefined,
                      }}
                    />
                  ),
              )}
            </div>
            <div className={styles.basketShade} />
            <img
              className={cx(styles.basketImage, styles.basketFront)}
              src={basket.src}
              width={basket.width}
              height={basket.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </Container>
    </section>
  );
}

/** A floating prop: its image, or the drawn price tag; nothing without either. */
function Prop({ prop, index }: { prop: VdtProp; index: number }) {
  if (!prop.src && !prop.drawn) return null;
  const style = {
    ...prop.position,
    width: prop.width,
    '--i': index,
    '--rotate': `${prop.rotate ?? 0}deg`,
  } as CSSProperties;
  return (
    <div className={cx(styles.prop, prop.wideOnly && styles.wideOnly)} style={style} aria-hidden="true">
      <div className={styles.propFloat}>
        {prop.drawn === 'priceTag' ? (
          <PriceTag />
        ) : (
          <img
            className={styles.propImage}
            src={prop.src}
            width={prop.imageWidth}
            height={prop.imageHeight}
            alt=""
            loading="lazy"
            decoding="async"
          />
        )}
      </div>
    </div>
  );
}

/** A white price tag with a mint edge, a barcode and a string through its hole. */
function PriceTag() {
  const bars = [3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1, 1, 2];
  let x = 58;
  return (
    <svg className={styles.propImage} viewBox="0 0 240 130" focusable="false">
      {/* The string, looping up from the hole. */}
      <path
        d="M37 64 C20 40 30 6 62 8 C92 10 96 40 70 52"
        fill="none"
        stroke="#c9a46a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* The tag: a mint edge under the white card, a hole at its pointed end. */}
      <path
        fillRule="evenodd"
        d="M30 52 L60 34 H226 Q234 34 234 42 V112 Q234 120 226 120 H60 L30 102 Z M44 70 a7 7 0 1 0 0.01 0 Z"
        fill="var(--color-accent)"
      />
      <path
        fillRule="evenodd"
        d="M30 46 L60 28 H226 Q234 28 234 36 V104 Q234 112 226 112 H60 L30 94 Z M44 70 a7 7 0 1 0 0.01 0 Z"
        fill="#fff"
        stroke="rgb(0 0 0 / 0.08)"
      />
      {bars.map((width, index) => {
        const bar = <rect key={index} x={x} y="46" width={width * 2.4} height="48" fill="#15111b" />;
        x += width * 2.4 + (index % 3 === 0 ? 3.6 : 2.4);
        return bar;
      })}
    </svg>
  );
}
