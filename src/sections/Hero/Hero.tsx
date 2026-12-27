import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Container } from '../../components/layout/Container';
import { Button } from '../../components/ui/Button';
import { Wordmark } from '../../components/brand/Wordmark';
import { LogoMarquee } from '../../components/ui/LogoMarquee';
import {
  DEFAULT_SLOT_TIMING,
  SlotText,
  getSlotTextDuration,
  getSlotTextLandingTime,
  type SlotHighlight,
} from '../../components/ui/SlotText';
import { bookingHref } from '../../content/contact';
import { partners } from '../../content/partners';
import { useFontsReady } from '../../hooks/useFontsReady';
import { useInView } from '../../hooks/useInView';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import type { CSSVariables } from '../../lib/cssVars';
import { HeroAtmosphere } from './HeroAtmosphere';
import { HeroLever, type HeroLeverMode } from './HeroLever';
import { HeroScene, type HeroSceneMode, type KeepOutElement } from './HeroScene';
import { HeroPhones } from './HeroPhones';
import styles from './Hero.module.css';

export interface HeroProps {
  /**
   * `partners` (default): headline and lever, the partner banner at the bottom; the burst
   * lands in the banner. `mockups`: the use-case phones rise from the bottom of the first
   * screen in the banner's place, the banner follows below, and the burst lands in the banner
   * there (the phones carry no logos).
   */
  variant?: 'partners' | 'mockups';
}

/**
 * The headline is one <h1>. Its first line fades in together with the lever; only the word
 * rolls on the reels, once the lever has been pulled: "playable." on the entrance, then the
 * next word of the list on every later pull, round and round.
 */
const HEADLINE_LEAD = 'Make marketing';
/** Under the headline (owner: one sentence). */
const HERO_SUBTITLE = ['We turn your promotions into branded games.'] as const;
/** "Campaigns": the campaigns gallery. */
const CAMPAIGNS_HREF = '/campaigns';
const HEADLINE_WORDS = ['playable', 'interactive', 'engaging', 'dynamic'] as const;
const headlineWord = (spin: number): string => `${HEADLINE_WORDS[spin % HEADLINE_WORDS.length] ?? HEADLINE_WORDS[0]}.`;
const HEADLINE_WORD = headlineWord(0);
/** The word and its full stop are in the accent colour. */
const HEADLINE_HIGHLIGHTS: readonly SlotHighlight[] = [...HEADLINE_WORDS, '.'].map((match) => ({
  match,
  className: styles.accent,
}));
const DISPLAY_FONT = '800 1em "Plus Jakarta Sans"';

const HEADLINE_TIMING = DEFAULT_SLOT_TIMING;
/** Without the burst the banner row appears while the last reels are still landing. */
const ROW_REVEAL_DELAY = Math.round(getSlotTextDuration(HEADLINE_WORD, HEADLINE_TIMING) * 0.62);
const HEADLINE_LANDING_TIME = getSlotTextLandingTime(HEADLINE_WORD, HEADLINE_TIMING);

/** The anticipation beat: the burst never starts sooner than this after mount (ms). */
const MIN_ANTICIPATION = 300;
/** If the 3D scene is not ready by then, the headline starts without the burst (ms). */
const SCENE_DEADLINE = 2500;
/** If the scene never gives the cue for the lever (e.g. a hidden tab), the headline starts anyway (ms). */
const BURST_WATCHDOG = 3200;
/**
 * The beat between the cue and the headline when there is no lever to pull (narrow screens,
 * no 3D lever). Equal to the time the lever takes to reach its stop: PULL_DELAY + PULL_TIME
 * in createLeverScene.ts (ms).
 */
const PULL_BEAT = 1100;
/** If the lever never reports that it hit its stop, the headline starts anyway (ms). */
const PULL_WATCHDOG = 1900;
/**
 * If the scene never reports that the logos landed in the banner row (a hidden tab, the hero
 * scrolled away, a stalled GPU), the row takes over anyway, this long after the burst started (ms).
 */
const HANDOFF_WATCHDOG = 4200;
/**
 * Once a word has landed, the lever pulls itself after this rest and the next word rolls in
 * (only while the hero is on screen in a visible tab, and never under reduced motion) (ms).
 */
const AUTO_PULL_DELAY = 3000;
/** Cross-fade from the flying logos to the banner row's own logos (ms). */
const HANDOFF_FADE = 300;
/** The row rests this long after the cross-fade before it starts rolling (ms). */
const ROLL_BEAT = 400;

const HERO_STYLE: CSSVariables = { '--hero-handoff': `${HANDOFF_FADE}ms` };

/**
 * The entrance, in order:
 * - `loading`: black stage and atmosphere while fonts and the 3D scenes load (anticipation).
 * - `burst`: the partner logos fly out from the centre and hang for a moment.
 * - `pull`: the logos leave for the banner row; "Make marketing" and the lever beside it
 *   appear together, and the lever is pulled.
 * - `headline`: the lever hits its stop and "playable." rolls in on the reels.
 * - `done`: everything has landed.
 *
 * The banner row runs beside it: when the flying logos have landed in the row (`handedOff`),
 * the row's own logos fade in over them and the 3D layer fades out; a beat later the row
 * starts `rolling` and the 3D layer is removed. Without the burst the row fades in while the
 * headline lands, and the lever stands still (the 3D lever as soon as it is ready, a picture until then).
 */
type Phase = 'loading' | 'burst' | 'pull' | 'headline' | 'done';

/** Legal moves. Anything else is ignored, so a late event can never rewind or replay the entrance. */
const NEXT: Record<Phase, readonly Phase[]> = {
  loading: ['burst', 'headline', 'done'],
  burst: ['pull', 'headline', 'done'],
  pull: ['headline', 'done'],
  headline: ['done'],
  done: [],
};

const advance = (to: Phase) => (from: Phase): Phase => (NEXT[from].includes(to) ? to : from);

export function Hero({ variant = 'partners' }: HeroProps) {
  const mockups = variant === 'mockups';
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const fanRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const fontsReady = useFontsReady(DISPLAY_FONT);
  const inView = useInView(sectionRef);

  const [phase, setPhase] = useState<Phase>('loading');
  const [sceneReady, setSceneReady] = useState(false);
  const [anticipated, setAnticipated] = useState(false);
  const [burstPlayed, setBurstPlayed] = useState(false);
  const [cued, setCued] = useState(false);
  const [leverOut, setLeverOut] = useState(false);
  const [headlineLanding, setHeadlineLanding] = useState(false);
  const [handedOff, setHandedOff] = useState(false);
  const [rolling, setRolling] = useState(false);
  // After the entrance the lever is pulled again (by the visitor, or by itself after a rest):
  // each pull rolls in the next word.
  const [spin, setSpin] = useState(0);
  const [respinning, setRespinning] = useState(false);
  const [pullRequest, setPullRequest] = useState(0);
  // An automatic pull was asked for and its stop has not been reported yet.
  const [awaitingPull, setAwaitingPull] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => document.visibilityState === 'visible');
  const phaseRef = useRef(phase);

  useEffect(() => {
    phaseRef.current = phase;
  });

  // Reduced motion: no entrance at all. Latched, so turning it off later cannot replay anything.
  if (reducedMotion && phase !== 'done') setPhase('done');
  if (reducedMotion && !headlineLanding) setHeadlineLanding(true);
  if (reducedMotion && !handedOff) setHandedOff(true);

  // Scrolled away before the entrance ended (a quick scroll after load, or a reload further down
  // the page): nobody sees it, so it ends at once, as under reduced motion, instead of running
  // its timers, 3D and re-renders off-screen. Latched like the above; the visitor comes back
  // to the finished hero, and the automatic pulls (in view only) carry on from there.
  if (!inView && phase !== 'done') {
    setPhase('done');
    if (!headlineLanding) setHeadlineLanding(true);
    if (!handedOff) setHandedOff(true);
    if (!rolling) setRolling(true);
  }

  useEffect(() => {
    const id = window.setTimeout(() => setAnticipated(true), MIN_ANTICIPATION);
    return () => window.clearTimeout(id);
  }, []);

  // loading -> burst: as soon as the scene is ready (and the anticipation beat has passed).
  useEffect(() => {
    if (phase !== 'loading' || !sceneReady || !anticipated) return;
    setBurstPlayed(true);
    setPhase(advance('burst'));
  }, [phase, sceneReady, anticipated]);

  // Fail-safes: the headline must never wait for 3D that is late, hidden or stuck.
  useEffect(() => {
    if (phase !== 'loading' && phase !== 'burst' && phase !== 'pull') return;
    const wait =
      phase === 'loading' ? SCENE_DEADLINE : phase === 'burst' ? BURST_WATCHDOG : leverOut ? PULL_BEAT : PULL_WATCHDOG;
    const id = window.setTimeout(() => setPhase(advance('headline')), wait);
    return () => window.clearTimeout(id);
  }, [phase, leverOut]);

  // headline -> done.
  const rolled = phase === 'headline' && fontsReady;
  useEffect(() => {
    if (!rolled) return;
    const landingId = window.setTimeout(() => setHeadlineLanding(true), ROW_REVEAL_DELAY);
    const doneId = window.setTimeout(() => setPhase(advance('done')), HEADLINE_LANDING_TIME);
    return () => {
      window.clearTimeout(landingId);
      window.clearTimeout(doneId);
    };
  }, [rolled]);

  // Fail-safe: logos that never report their landing must not be left in mid-air.
  useEffect(() => {
    if (!burstPlayed || handedOff) return;
    const id = window.setTimeout(() => setHandedOff(true), HANDOFF_WATCHDOG);
    return () => window.clearTimeout(id);
  }, [burstPlayed, handedOff]);

  // With the burst the row appears when the logos have landed in it; without, while the headline lands.
  const rowShown = handedOff || (headlineLanding && !burstPlayed);
  useEffect(() => {
    if (!rowShown) return;
    const id = window.setTimeout(() => setRolling(true), HANDOFF_FADE + ROLL_BEAT);
    return () => window.clearTimeout(id);
  }, [rowShown]);

  // A re-roll lasts until the word has landed again; until then the lever stays down.
  useEffect(() => {
    if (!respinning) return;
    const id = window.setTimeout(() => setRespinning(false), getSlotTextLandingTime(headlineWord(spin), HEADLINE_TIMING));
    return () => window.clearTimeout(id);
  }, [respinning, spin]);

  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  // The automatic pull: the rest restarts after every pull, the visitor's included. Without a
  // 3D lever to pull (narrow screens, no WebGL) the word rolls on by itself.
  const autoPlay = phase === 'done' && !respinning && !awaitingPull && !reducedMotion && inView && pageVisible;
  useEffect(() => {
    if (!autoPlay) return;
    const id = window.setTimeout(() => {
      if (leverOut) {
        setSpin((count) => count + 1);
        setRespinning(true);
      } else {
        setPullRequest((count) => count + 1);
        setAwaitingPull(true);
      }
    }, AUTO_PULL_DELAY);
    return () => window.clearTimeout(id);
  }, [autoPlay, leverOut, spin]);

  // Fail-safe: a lever that never reports the stop of an automatic pull (its render loop paused,
  // a lost WebGL context) must not stop the words: the next one rolls in without it.
  useEffect(() => {
    if (!awaitingPull) return;
    const id = window.setTimeout(() => {
      setAwaitingPull(false);
      setSpin((count) => count + 1);
      setRespinning(true);
    }, PULL_WATCHDOG);
    return () => window.clearTimeout(id);
  }, [awaitingPull]);

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const cue = useCallback(() => {
    setCued(true);
    setPhase(advance('pull'));
  }, []);
  const startHeadline = useCallback(() => setPhase(advance('headline')), []);
  const handOff = useCallback(() => setHandedOff(true), []);
  const handleLeverOut = useCallback(() => setLeverOut(true), []);
  // A 3D lever that arrives late is not pulled for the entrance: if the entrance is waiting for
  // the pull, the headline starts at once (not after the fail-safe).
  const handleLeverBack = useCallback(() => {
    if (phaseRef.current === 'pull') setPhase(advance('headline'));
    setLeverOut(false);
  }, []);
  // Development check of the pop (see createHeroScene.ts): the copy, the lever and the phones.
  const keepOut = useCallback((): KeepOutElement[] => {
    const fan = fanRef.current;
    const phones = Array.from(fan?.querySelectorAll('figure') ?? [], (element) => ({ label: 'phones', element }));
    const bubbles = Array.from(fan?.querySelectorAll('figcaption:not(.visually-hidden)') ?? [], (element) => ({
      label: 'caption bubble',
      element,
    }));
    return [
      { label: 'headline', element: titleRef.current },
      { label: 'lever', element: sectionRef.current?.querySelector(`.${styles.lever}`) ?? null },
      ...phones,
      ...bubbles,
    ];
  }, []);
  // The lever hit its stop: the entrance's pull starts the headline (a no-op if the fail-safes
  // already did); a later pull rolls in the next word.
  const handlePulled = useCallback((reroll: boolean) => {
    if (!reroll) {
      setPhase(advance('headline'));
      return;
    }
    if (phaseRef.current !== 'done') return;
    setAwaitingPull(false);
    setSpin((count) => count + 1);
    setRespinning(true);
  }, []);

  const headlineStarted = phase === 'headline' || phase === 'done';
  // "Make marketing" comes with the lever (or, without the pull, with the word).
  const leadShown = fontsReady && (phase === 'pull' || headlineStarted);
  // A scene that arrives after the deadline is not shown at all: the row has the logos.
  // Reduced motion switched on mid-flight removes the flying logos at once.
  const sceneMode: HeroSceneMode =
    reducedMotion || rolling || (!burstPlayed && phase !== 'loading')
      ? 'off'
      : handedOff
        ? 'leave'
        : burstPlayed
          ? 'burst'
          : 'hold';
  // The lever is pulled on the cue; without a cue it stands still and comes with the headline.
  const leverMode: HeroLeverMode =
    phase === 'loading' || phase === 'burst' ? 'hold' : cued && !reducedMotion ? 'pull' : 'static';
  const light = phase === 'loading' ? 'idle' : phase === 'burst' ? 'burst' : 'lit';

  // The partner banner. The row is in the page from the start, unseen and held at its start
  // position: the flying logos land exactly on its logos, which then take over.
  const banner = (
    <div className={styles.banner}>
      <h2 className={cx('t-label', styles.bannerTitle)}>Proudly supported by</h2>
      <div className={styles.band}>
        <LogoMarquee
          logos={partners}
          paused={!rolling}
          rootRef={rowRef}
          className={cx(styles.row, rowShown && styles.rowShown)}
        />
      </div>
    </div>
  );

  // Partners: behind the copy. Mockups: in front of it, so the logos can land in the caption
  // bubbles (which lie on the phones) and pass over the phones on their way to the banner.
  const scene = (
    <HeroScene
      mode={sceneMode}
      composition={variant}
      rowRef={rowRef}
      keepOut={mockups ? keepOut : undefined}
      className={mockups ? styles.sceneFront : undefined}
      onReady={handleSceneReady}
      onSettle={cue}
      onLanded={handOff}
      onUnavailable={startHeadline}
    />
  );

  return (
    <section
      ref={sectionRef}
      className={cx(styles.hero, mockups && styles.mockups, headlineStarted && styles.framed)}
      style={HERO_STYLE}
      aria-labelledby={titleId}
      data-phase={phase}
    >
      <HeroAtmosphere light={light} paused={!inView} fadeBottom={mockups}>
        {!mockups && scene}
      </HeroAtmosphere>

      <Container className={styles.inner}>
        <header className={styles.topbar}>
          <Wordmark />
        </header>

        <div className={styles.content}>
          <div className={styles.stack}>
            <h1 ref={titleRef} id={titleId} className={cx('t-display-xl', styles.title)}>
              <span className={cx(styles.lead, leadShown && styles.leadShown)}>{HEADLINE_LEAD} </span>
              {/* A new key per pull mounts fresh reels, so the next word rolls in. */}
              <SlotText
                key={spin}
                text={headlineWord(spin)}
                highlights={HEADLINE_HIGHLIGHTS}
                play={fontsReady && headlineStarted}
                timing={HEADLINE_TIMING}
              />
            </h1>

            {/* After the heading in reading order; CSS places it left of the headline. */}
            <HeroLever
              mode={leverMode}
              ready={phase === 'done' && !respinning && !reducedMotion}
              pullRequest={pullRequest}
              className={styles.lever}
              onPulled={handlePulled}
              onUnavailable={handleLeverOut}
              onAvailable={handleLeverBack}
            />
            {/* Under the headline: the subtitle and the two calls to action, shown with the
                headline. Hung below it (out of the flow), so the headline, the lever and the
                logo burst around them keep their places. */}
            <div className={cx(styles.after, fontsReady && headlineStarted && styles.afterShown)}>
              {/* TODO(owner): review copy */}
              <p className={cx('t-body-l', styles.subtitle)}>
                {HERO_SUBTITLE.map((line, index) => (
                  <span key={line} className={styles.subtitleLine}>
                    {line}
                    {index < HERO_SUBTITLE.length - 1 && ' '}
                  </span>
                ))}
              </p>
              <div className={styles.actions}>
                <Button href={bookingHref} size="lg">
                  Book a meeting
                </Button>
                <Button href={CAMPAIGNS_HREF} size="lg" variant="secondary">
                  Campaigns
                </Button>
              </div>
            </div>
          </div>
        </div>

        {!mockups && banner}
      </Container>

      {/* Mockups: the use cases, playing from the start, their tops in the first screen and the
          rest below. The banner row follows the phones; the flying logos land there. */}
      {mockups && (
        <div ref={fanRef} className={styles.phones}>
          <HeroPhones />
        </div>
      )}
      {mockups && <Container className={styles.below}>{banner}</Container>}

      {mockups && scene}
    </section>
  );
}
