import { useEffect, useId, useRef, useState, type AnimationEvent, type CSSProperties } from 'react';
import { Container } from '../../components/layout/Container';
import { Button } from '../../components/ui/Button';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { kordleShowcase } from '../../content/kordleShowcase';
import { useEntryReplay } from '../../hooks/useEntryReplay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import { burstConfetti } from '../../lib/confettiBurst';
import styles from './KordleShowcase.module.css';

/**
 * The entrance starts once the section's top is above this share of the viewport, from below
 * (a little later than the other sections, so the section is well in view when it starts).
 */
const START_LINE = 0.5;
/**
 * The "you won" moment (ms from the entrance's start; keep equal to --win-at in the CSS module):
 * the phone has risen in and the tiles have popped in (the whole mockup is in), its recording
 * starts, it pops, golden rays flash behind it and confetti bursts from its top over the whole
 * screen.
 */
const WIN_MS = 1150;
/** How much of the screen the section must still cover at the win for the confetti to burst. */
const CONFETTI_MIN_SEEN = 0.5;
/** The full-screen confetti's colours: Kòrdle's yellow and blue, coral, mint, lilac. */
const CONFETTI_COLORS = ['#fad63c', '#0997e5', '#ff7a6b', '#3ccf9a', '#9b7bf0'] as const;

/**
 * Kòrdle, the daily word game in Papiamentu, laid out like scratcher.io's "Competitions &
 * giveaways" section, on the brand's soft gray (Week Knallers above is white): the only divider between the two is
 * the owner's cartoon caracara (Kòrdle's bird) in flight, in the space at the section's top,
 * a little left of centre. Mirrored against Week Knallers
 * (whose phone is on the right): on the left one phone (the hero's), standing free on the gray,
 * with three white cards on its left, like the Week Knallers cards (the next word's countdown,
 * today's word, today's players); on the right the text (a green eyebrow, a title whose last lines are
 * Batakaso's green, a paragraph and one button). Stacked, the text comes first.
 *
 * Entrance (replays like the other sections, useEntryReplay), from the plain soft-gray section:
 * the bird glides in, the text line by line, the phone rises, the cards slide out of it one by one; once
 * the whole mockup is in it wins (its recording starts, it pops, golden rays flash, a "You won!"
 * badge pops and floats away: it ends the entrance; and confetti bursts from the phone's top over
 * the whole screen, confettiBurst, and falls away); after that the cards float gently and the
 * bird hovers at its spot. Reduced motion and print: static and complete,
 * the bird at its spot, the phone showing its still under reduced motion.
 */
export function KordleShowcase() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means static from then on.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [entry, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: START_LINE });
  const { eyebrow, title, titleHighlight, summary, cta, clip, divider, cards } = kordleShowcase;

  // At the win the confetti bursts from the phone's top over the whole screen (about 3 s) and
  // falls away. It lives its own life: the entrance's end does not cut it off; a reset (the
  // section wholly below the viewport again), reduced motion or unmount stops it.
  const stopConfettiRef = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (entry === 'done' && !stillForGood) return;
    stopConfettiRef.current?.();
    stopConfettiRef.current = undefined;
    if (entry !== 'playing') return;
    const timeoutId = window.setTimeout(() => {
      const stage = stageRef.current?.getBoundingClientRect();
      const section = sectionRef.current?.getBoundingClientRect();
      if (!stage || !section) return;
      // Scrolled past (or back up) before the win: no confetti over another section (owner).
      // It bursts only while the section still covers CONFETTI_MIN_SEEN of the screen. The
      // section, not the phone: on phones the phone sits below the text, often still under the
      // fold at the win, for a visitor who stopped to read.
      const seen = Math.min(section.bottom, window.innerHeight) - Math.max(section.top, 0);
      if (seen < window.innerHeight * CONFETTI_MIN_SEEN) return;
      stopConfettiRef.current = burstConfetti(
        // From the phone's top, kept on screen when the phone is still below the fold.
        { x: stage.left + stage.width / 2, y: Math.min(stage.top + stage.height * 0.12, window.innerHeight * 0.85) },
        CONFETTI_COLORS,
      );
    }, WIN_MS);
    return () => window.clearTimeout(timeoutId);
  }, [entry, stillForGood]);
  useEffect(() => () => stopConfettiRef.current?.(), []);

  // The recording waits (on its first frame) until the win.
  const [phoneIn, setPhoneIn] = useState(false);
  useEffect(() => {
    if (entry !== 'playing') {
      setPhoneIn(entry === 'done');
      return;
    }
    const timeoutId = window.setTimeout(() => setPhoneIn(true), WIN_MS);
    return () => window.clearTimeout(timeoutId);
  }, [entry]);

  // The win's badge floats away last: it ends the entrance.
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (entry === 'playing' && event.target === badgeRef.current) finishEntry();
  };

  const order = (index: number) => ({ '--i': index }) as CSSProperties;
  const lines = [...title, ...titleHighlight];

  return (
    <section
      ref={sectionRef}
      id={kordleShowcase.id}
      className={cx(styles.showcase, entry !== 'done' && styles.motion, entry !== 'waiting' && styles.on)}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      {/* The divider from Week Knallers: the flying caracara (decorative), a little left of the
          container's centre (--bird-shift in the CSS module). */}
      <Container className={styles.divider} aria-hidden="true">
        <img
          className={styles.bird}
          src={divider.src}
          width={divider.width}
          height={divider.height}
          alt=""
          aria-hidden="true"
          decoding="async"
          loading="lazy"
          draggable={false}
        />
      </Container>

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
                {index >= title.length ? (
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
          <div ref={stageRef} className={styles.stage}>
            {/* Golden rays behind the phone, flashing at the win (entrance only). */}
            <span className={styles.rays} />

            <div className={styles.phone}>
              <PhoneScreen clip={clip} className={styles.phoneBody} hold={!phoneIn} />
            </div>

            {/* The win (entrance only): a badge pops over the phone's top, then floats away. */}
            {/* TODO(owner): review copy */}
            <span ref={badgeRef} className={styles.winBadge}>
              <TrophyIcon />
              You won!
            </span>

            {/* The next word's countdown, at the phone's top left. */}
            <span className={cx(styles.panel, styles.countdown)} style={order(0)}>
              <span className={styles.countdownDot} />
              {cards.countdown}
            </span>

            {/* Today's word: two guesses, the second one right. */}
            <span className={cx(styles.panel, styles.word)} style={order(1)}>
              <span className={styles.panelHead}>
                <span className={styles.panelName}>{cards.word.title}</span>
                <span className={styles.panelBadge}>{cards.word.badge}</span>
              </span>
              {cards.word.guesses.map((guess) => (
                <span key={guess.word} className={styles.guess}>
                  {guess.marks.map((mark, index) => (
                    <span key={index} className={cx(styles.letter, styles[mark])}>
                      {guess.word[index]}
                    </span>
                  ))}
                </span>
              ))}
              <span className={styles.wordResult}>
                <TrophyIcon />
                {cards.word.result}
              </span>
            </span>

            {/* Today's players, with the week in bars, at the phone's lower left. */}
            <span className={cx(styles.panel, styles.players)} style={order(2)}>
              <span className={styles.playersText}>
                <span className={styles.playersLabel}>
                  <PlayersIcon />
                  {cards.players.label}
                </span>
                <span className={styles.playersValue}>{cards.players.value}</span>
                <span className={styles.playersChange}>{cards.players.change}</span>
              </span>
              <span className={styles.bars}>
                {cards.players.days.map((day, index) => (
                  <span key={index} className={styles.bar} style={{ height: `${day * 100}%` }} />
                ))}
              </span>
            </span>
          </div>
        </div>
      </Container>
    </section>
  );
}

/** A trophy, as a line icon (24 x 24, in the text's colour). */
function TrophyIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" focusable="false">
      <path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
    </svg>
  );
}

/** Two people, as a line icon (24 x 24, in the text's colour). */
function PlayersIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" focusable="false">
      <path d="M9 11a3.25 3.25 0 1 0 0-6.5A3.25 3.25 0 0 0 9 11ZM3 19.5c.6-3.2 3-5 6-5s5.4 1.8 6 5M15.5 4.8a3.25 3.25 0 0 1 0 6M17.5 14.8c1.9.6 3.2 2.3 3.5 4.7" />
    </svg>
  );
}
