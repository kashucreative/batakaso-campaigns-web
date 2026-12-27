import {
  useEffect,
  useId,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type FocusEvent,
} from 'react';
import { Container } from '../../components/layout/Container';
import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { weekKnallersShowcase } from '../../content/weekKnallersShowcase';
import { useEntryReplay, type EntryState } from '../../hooks/useEntryReplay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import styles from './WeekKnallersShowcase.module.css';

/** The entrance starts once the section's top is above this share of the viewport's height. */
const START_LINE = 0.25;

/**
 * Week Knallers, Van den Tweel's price-guessing game ("the weekly flyer became a game"), laid
 * out like scratcher.io's "Your brand" section: on white, the text on the left in dark ink (a
 * green eyebrow, a two-line title whose second line is in Batakaso's green, a
 * subtitle and four checked items); on the right one phone (the hero's) playing the game's
 * recording with, overlapping it, the brand kit card (logo, colours, font, prize), the game's
 * web address and a custom-CSS card. (The switch to a neutral template is gone: owner,
 * 2026-12-26, only the real gameplay.)
 *
 * Entrance (replays like the other sections, useEntryReplay: it plays when the section is
 * scrolled into from above, and again after the visitor has scrolled back up above it): the
 * text comes in line by line and the items one by one, each check drawing itself; the phone
 * turns into view in 3D and its cards come out of it (the brand kit fills: its rows, then the
 * swatches); the web address comes last and ends it. Keyboard focus in the content before
 * the entrance has ended shows the final state at once. Settled, the phone group tilts gently
 * toward a fine pointer, or floats gently on touch screens. Reduced motion and print: static and
 * complete (the phone's still under reduced motion).
 *
 * The section arrives as a card over the end of the Batakaso stage above (rounded top corners
 * and a soft shadow, in CSS; no fade).
 */
export function WeekKnallersShowcase() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const urlRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means static from then on.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [played, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: START_LINE });
  // Keyboard focus in the content before the entrance has ended: the final state at once. Kept
  // until the entrance is reset (the section wholly below the viewport again), so it replays.
  const [skipped, setSkipped] = useState(false);
  const [seenPlayed, setSeenPlayed] = useState(played);
  if (played !== seenPlayed) {
    setSeenPlayed(played);
    if (played === 'waiting') setSkipped(false);
  }
  const entry: EntryState = skipped ? 'done' : played;
  const { eyebrow, title, subtitle, items, useCase, logo, kit, url, css } = weekKnallersShowcase;

  // Settled, on a fine pointer that can hover: the phone group tilts very gently toward the
  // pointer (at most about 6deg), eased in rAF, while the pointer is over the section; back to
  // flat when it leaves. Not under reduced motion, nor on touch (the bob instead).
  useEffect(() => {
    const section = sectionRef.current;
    const scene = sceneRef.current;
    if (stillForGood || entry !== 'done' || !section || !scene) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    let toX = 0;
    let toY = 0;
    let box: DOMRect | null = null;
    const tick = () => {
      x += (toX - x) * 0.08;
      y += (toY - y) * 0.08;
      const settled = Math.abs(toX - x) < 0.01 && Math.abs(toY - y) < 0.01;
      if (settled && toX === 0 && toY === 0) {
        scene.style.removeProperty('transform');
        frame = 0;
        return;
      }
      scene.style.transform = `perspective(1400px) rotateX(${y.toFixed(2)}deg) rotateY(${x.toFixed(2)}deg)`;
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    const run = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      box ??= scene.getBoundingClientRect();
      const dx = (event.clientX - (box.left + box.width / 2)) / (box.width * 1.5);
      const dy = (event.clientY - (box.top + box.height / 2)) / (box.height * 1.5);
      toX = Math.max(-1, Math.min(1, dx)) * 6;
      toY = Math.max(-1, Math.min(1, dy)) * -4;
      run();
    };
    const forget = () => {
      box = null;
    };
    const onLeave = () => {
      toX = 0;
      toY = 0;
      run();
    };
    section.addEventListener('pointerenter', forget);
    section.addEventListener('pointermove', onMove);
    section.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', forget, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      section.removeEventListener('pointerenter', forget);
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', forget);
      scene.style.removeProperty('transform');
    };
  }, [entry, stillForGood]);

  // The web address pops in last (the latest end of the entrance's animations): it ends it.
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (entry !== 'done' && event.target === urlRef.current) finishEntry();
  };

  const order = (index: number) => ({ '--i': index }) as CSSProperties;
  const logoStyle = {
    '--logo': `url("${logo.src}")`,
    aspectRatio: `${logo.width} / ${logo.height}`,
  } as CSSProperties;

  return (
    <section
      ref={sectionRef}
      id={weekKnallersShowcase.id}
      className={cx(
        styles.showcase,
        entry !== 'done' && styles.motion,
        entry !== 'waiting' && styles.on,
      )}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      {/* coin divider parked (owner): CoinToss + content/coinDivider.ts, kept for later */}

      <Container
        className={styles.inner}
        onFocus={(event: FocusEvent<HTMLElement>) => {
          if (entry === 'done') return;
          // Keyboard focus only: a click or tap on the (still invisible) content must not jump.
          // (Browsers without :focus-visible throw on it: treat their focus as keyboard focus.)
          let keyboard = true;
          try {
            keyboard = event.target.matches(':focus-visible');
          } catch {
            /* keep true */
          }
          if (!keyboard) return;
          setSkipped(true);
          event.target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }}
      >
        <div className={styles.copy}>
          <p className={cx(styles.eyebrow, styles.fadeUp)} style={order(0)}>
            {eyebrow}
          </p>
          <h2 id={titleId} className={styles.title}>
            <span className={cx(styles.titleLine, styles.fadeUp)} style={order(1)}>
              {title[0]}
            </span>{' '}
            <span className={cx(styles.titleLine, styles.fadeUp)} style={order(2)}>
              <span className={cx('gradient-text', styles.titleBrand)}>{title[1]}</span>
            </span>
          </h2>
          <p className={cx(styles.subtitle, styles.fadeUp)} style={order(3)}>
            {subtitle}
          </p>

          <ul role="list" className={styles.items}>
            {items.map((item, index) => (
              <li key={item.title} className={styles.item} style={order(index)}>
                <svg className={styles.check} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path d="M4.5 10.5l3.75 3.75L15.75 6" pathLength={1} />
                </svg>
                <div>
                  <h3 className={styles.itemTitle}>{item.title}</h3>
                  <p className={styles.itemText}>{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div ref={sceneRef} className={styles.scene}>
          <div className={styles.stage}>
            <div className={styles.phone} aria-hidden="true">
              <PhoneScreen clip={useCase.clip} className={styles.phoneBody} />
              {/* A light sheen sweeping across the glass as the phone swings round. */}
              <span className={styles.sheen}>
                <span className={styles.sheenBand} />
              </span>
            </div>

            {/* The brand kit: what the game is dressed in. */}
            <div className={cx(styles.card, styles.kit)} aria-hidden="true">
              <div className={styles.kitHead}>
                <span className={styles.kitName}>Brand kit</span>
                <span className={styles.kitBadge}>{kit.badge}</span>
              </div>
              <div className={styles.kitRow} style={order(0)}>
                <span className={styles.kitLabel}>Logo</span>
                <span className={styles.kitLogo} style={logoStyle} />
              </div>
              <div className={styles.kitRow} style={order(1)}>
                <span className={styles.kitLabel}>Colours</span>
                <span className={styles.swatches}>
                  {kit.colours.map((colour, index) => (
                    <span
                      key={colour.name}
                      className={styles.swatch}
                      style={{ ...order(index), background: colour.value }}
                    />
                  ))}
                </span>
              </div>
              <div className={styles.kitRow} style={order(2)}>
                <span className={styles.kitLabel}>Font</span>
                <span className={styles.kitFont}>{kit.fontSample}</span>
              </div>
              <div className={cx(styles.kitRow, styles.kitRowWide)} style={order(3)}>
                <span className={styles.kitLabel}>Prize</span>
                <span className={styles.kitPrize}>{kit.prize}</span>
              </div>
            </div>

            {/* The game's own web address, at the phone's top corner. */}
            <div ref={urlRef} className={cx(styles.card, styles.url)} aria-hidden="true">
              <span className={styles.urlDot} />
              {url}
            </div>

            {/* A bit of the custom CSS, at the phone's lower corner. */}
            <div className={cx(styles.card, styles.code)} aria-hidden="true">
              <pre className={styles.codeText}>
                <span className={styles.codeComment}>{css.comment}</span>
                {'\n'}
                <span className={styles.codeSelector}>{css.selector}</span> {'{'}
                {css.declarations.map((declaration) => (
                  <span key={declaration.property}>
                    {'\n  '}
                    <span className={styles.codeProperty}>{declaration.property}</span>:{' '}
                    {'swatch' in declaration && (
                      <span className={styles.codeSwatch} style={{ background: declaration.swatch }} />
                    )}
                    <span className={styles.codeValue}>{declaration.value}</span>;
                  </span>
                ))}
                {'\n}'}
              </pre>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
