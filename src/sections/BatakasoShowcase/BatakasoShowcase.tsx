import { useEffect, useId, useRef, useState, type AnimationEvent, type CSSProperties } from 'react';
import { Container } from '../../components/layout/Container';
import { batakasoShowcase } from '../../content/batakasoShowcase';
import { useEntryReplay } from '../../hooks/useEntryReplay';
import { usePlayWhileInView } from '../../hooks/usePlayWhileInView';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import styles from './BatakasoShowcase.module.css';
import { MagicWord } from './MagicWord';
import { PitchLines, TrophyGlyph, WizardHatGlyph } from './ShowcaseArt';

/** When the reveal starts: the section's top this share of the viewport from its top. */
const REVEAL_AT = 0.33;
/** Share of the screen that must be on screen for the recording to play. */
const PLAY_THRESHOLD = 0.3;
/** When the screen powers on in the reveal: keep in step with --screen-at in the CSS. */
const SCREEN_ON_MS = 950;

/**
 * Batakaso's own game, on a stage. Scrolled into from above, it is first an empty dark stage
 * (the page's own dark, so the section above runs into it without a seam); when its top
 * passes about a third of the way down the viewport, the lights come on and the show starts:
 * two spotlights clunk on from the top corners, the full-bleed mint panel lights up, football
 * pitch markings draw themselves in behind the screen, the screen powers on like an old
 * monitor (and the recording starts), and a soft light sweeps the text in, block by block.
 * Faint pools of light stay on the panel. It replays like the benefits board (useEntryReplay);
 * entered from below it is simply lit. Reduced motion and print: lit from the start, and under
 * reduced motion the screen shows the still. The animation is CSS (classes and per-element
 * delays). Settled, the title's word magically turns into "Predict", then "Win", then back
 * (MagicWord), while on screen; not under reduced motion.
 */
export function BatakasoShowcase() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSweepRef = useRef<HTMLLIElement>(null);
  const ballRef = useRef<HTMLSpanElement>(null);
  // Which of the reveal's two last animations (the last sweep, the bouncing dot) have ended.
  const endedRef = useRef(new Set<EventTarget>());
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means lit from then on, never animated.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [entry, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: 1 - REVEAL_AT });
  const { title, titleMagic, subtitle, summary, qualities, screen } = batakasoShowcase;

  // The screen comes on SCREEN_ON_MS into the reveal; at once when the final state shows.
  const [screenOn, setScreenOn] = useState(false);
  useEffect(() => {
    if (entry !== 'playing') {
      setScreenOn(entry === 'done');
      return;
    }
    const timeoutId = window.setTimeout(() => setScreenOn(true), SCREEN_ON_MS);
    return () => window.clearTimeout(timeoutId);
  }, [entry]);

  // The recording loops, muted, from when the screen comes on, while it is on screen.
  usePlayWhileInView(videoRef, { threshold: PLAY_THRESHOLD, disabled: stillForGood || !screenOn, src: screen.src });

  // Lights off again (a replay): the recording goes back to its start.
  useEffect(() => {
    const video = videoRef.current;
    if (entry === 'waiting' && video && video.currentTime > 0) video.currentTime = 0;
  }, [entry]);

  // The reveal ends when both the last quality's sweep and the title's bouncing full stop
  // have ended, whichever is later: from then on, the final state (until a reset). Each run
  // starts with a clean slate.
  useEffect(() => {
    endedRef.current.clear();
  }, [entry]);
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (entry !== 'playing') return;
    if (event.target !== lastSweepRef.current && event.target !== ballRef.current) return;
    endedRef.current.add(event.target);
    if (endedRef.current.size === 2) finishEntry();
  };

  const sweep = (order: number) => ({ '--i': order }) as CSSProperties;

  return (
    <section
      ref={sectionRef}
      id={batakasoShowcase.id}
      className={cx(styles.showcase, entry !== 'done' && styles.motion, entry !== 'waiting' && styles.lit)}
      // Read by the Week Knallers section below, which fades in from dark while this is dark
      // (and fades that out with the mint while the lights come on).
      data-stage={entry === 'waiting' ? 'dark' : entry === 'playing' ? 'lighting' : 'lit'}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.mint} />
        <span className={cx(styles.beam, styles.beamLeft)} />
        <span className={cx(styles.beam, styles.beamRight)} />
      </div>

      <Container className={styles.inner}>
        <div className={styles.copy}>
          <h2 id={titleId} className={styles.title}>
            <span className={cx(styles.titleWord, styles.sweep)} style={sweep(0)}>
              {/* Settled, the word magically turns into the next and back (MagicWord). */}
              <MagicWord words={[title, ...titleMagic]} enabled={entry === 'done' && !stillForGood} />
            </span>
            {/* The full stop as a round ball, which bounces in like a football (the period is
                read from the hidden text). */}
            <span className="visually-hidden">.</span>
            <span ref={ballRef} className={styles.ball} aria-hidden="true" />
          </h2>
          <p className={cx(styles.subtitle, styles.sweep)} style={sweep(1)}>
            {subtitle}
          </p>
          <p className={cx('t-body-l', styles.summary, styles.sweep)} style={sweep(2)}>
            {summary}
          </p>

          <ul role="list" className={styles.qualities}>
            {qualities.map((quality, index) => (
              <li
                key={quality.title}
                ref={index === qualities.length - 1 ? lastSweepRef : undefined}
                className={cx(styles.quality, styles.sweep)}
                style={sweep(3 + index * 0.6)}
              >
                <span className={styles.glyph} aria-hidden="true">
                  {quality.glyph.kind === 'trophy' ? (
                    <TrophyGlyph className={styles.drawnGlyph} />
                  ) : quality.glyph.kind === 'wizardHat' ? (
                    <WizardHatGlyph className={styles.drawnGlyph} />
                  ) : (
                    quality.glyph.text
                  )}
                </span>
                <div className={styles.qualityText}>
                  <h3 className={styles.qualityTitle}>{quality.title}</h3>
                  <p className={styles.qualityLine}>{quality.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.media} aria-hidden="true">
          <PitchLines className={styles.pitch} lightClassName={styles.light} />
          <div className={styles.frame}>
            <div className={styles.screen} style={{ aspectRatio: `${screen.width} / ${screen.height}` }}>
              {stillForGood ? (
                <img
                  className={styles.video}
                  src={screen.poster}
                  width={screen.width}
                  height={screen.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <video
                  ref={videoRef}
                  className={styles.video}
                  src={screen.src}
                  poster={screen.poster}
                  width={screen.width}
                  height={screen.height}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  disablePictureInPicture
                  disableRemotePlayback
                  tabIndex={-1}
                />
              )}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
