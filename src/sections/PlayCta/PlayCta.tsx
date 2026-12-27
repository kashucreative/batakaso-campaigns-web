import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Container } from '../../components/layout/Container';
import { Button } from '../../components/ui/Button';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { playCta } from '../../content/playCta';
import { useEntryReplay } from '../../hooks/useEntryReplay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { burstConfetti } from '../../lib/confettiBurst';
import { cx } from '../../lib/cx';
import { createRandom } from '../../lib/random';
import { BOX_COUNT, SWAP_MS, SWAPS, assignPrizes, shuffleFrames, shufflePath, shuffleSwaps } from './game';
import styles from './PlayCta.module.css';

/** The entrance starts once the section's top is above this share of the viewport, from below. */
const START_LINE = 0.25;
/** The shuffle starts this long into the entrance (ms), once the boxes have dropped in (keep in
    step with `--box-at` and `--box-step` in the CSS module). */
const SHUFFLE_AT = 1250;
/** After "Shuffle again", the lids drop back on first (ms). */
const AGAIN_AT = 520;
/** How far a box rises passing in front, and sinks passing behind, in a swap (share of its width). */
const ARC_FRONT = 0.3;
const ARC_BACK = 0.1;
/** How much bigger (in front) or smaller (behind) a box gets in a swap. */
const ARC_SCALE = 0.07;
/** Rays in a burst (the runner's fireworks have ten as well). */
const RAYS = 10;
/** The confetti bursts out of the box picked as its lid pops off (ms after the pick; `--lid-at`
    in the CSS module is 120 ms, and the lid is off about 150 ms later). */
const CONFETTI_AT = 200;
/** The confetti's colours: the brand's (fresh green, mint, primary blue, deep navy, and its soft
    grey a little darker, to show on white). */
const CONFETTI_COLOURS = ['#2bc48a', '#5df9c0', '#1a73e8', '#0d1b2a', '#c9ced4'] as const;

/** The boxes' colours, by box id (the shuffle moves them between slots). */
const BOX_TONES = ['green', 'blue', 'navy'] as const;

// One colour and one prize per box.
if (BOX_TONES.length !== BOX_COUNT || playCta.prizes.length !== BOX_COUNT) {
  throw new Error(
    `PlayCta: ${BOX_COUNT} boxes need ${BOX_COUNT} colours and ${BOX_COUNT} prizes (have ${BOX_TONES.length} and ${playCta.prizes.length}).`,
  );
}

/** The bursts out of the picked box: centre (viewBox units, the box's top at 0, 0), radius, delay. */
const PICK_BURSTS = [
  { x: -74, y: -34, r: 30, delay: 0, colours: ['var(--fw-mint)', 'var(--fw-green)'] },
  { x: 78, y: -50, r: 26, delay: 120, colours: ['var(--fw-blue)', 'var(--fw-ink)'] },
  { x: 4, y: -96, r: 24, delay: 240, colours: ['var(--fw-green)', 'var(--fw-blue)'] },
] as const;

/** The fireworks around the Book button: centre (viewBox units), radius, delay (ms), colours. */
const BOOK_BURSTS = [
  { x: -205, y: -62, r: 42, delay: 0, colours: ['var(--fw-mint)', 'var(--fw-green)'] },
  { x: 198, y: -78, r: 38, delay: 160, colours: ['var(--fw-ink)', 'var(--fw-blue)'] },
  { x: 12, y: -118, r: 30, delay: 320, colours: ['var(--fw-green)', 'var(--fw-mint)'] },
  { x: -236, y: 26, r: 26, delay: 480, colours: ['var(--fw-blue)', 'var(--fw-mint)'] },
  { x: 234, y: 18, r: 28, delay: 620, colours: ['var(--fw-mint)', 'var(--fw-ink)'] },
] as const;

type Phase = 'idle' | 'picked';

const PHASE_CLASS = { idle: 'isIdle', picked: 'isPicked' } as const satisfies Record<Phase, string>;

interface Pick {
  slot: number;
  /** Prize indexes by slot. */
  prizes: number[];
}

/** A burst of rays and dots (the runner's fireworks' line art), drawn around (x, y). */
function Burst({
  x,
  y,
  r,
  colours,
  className,
  style,
}: {
  x: number;
  y: number;
  r: number;
  colours: readonly [string, string];
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <g className={cx(styles.burst, className)} style={style}>
      {Array.from({ length: RAYS }, (_, index) => {
        const angle = (index / RAYS) * Math.PI * 2 + r;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        return (
          <g key={index}>
            <line
              x1={x + dx * r * 0.45}
              y1={y + dy * r * 0.45}
              x2={x + dx * r}
              y2={y + dy * r}
              style={{ stroke: colours[index % 2] }}
            />
            <circle cx={x + dx * r * 1.22} cy={y + dy * r * 1.22} r={Math.max(1.6, r * 0.06)} style={{ fill: colours[(index + 1) % 2] }} />
          </g>
        );
      })}
    </g>
  );
}

/** A sentence whose full stop is drawn as the green Batakaso dot (read as a plain "."). */
function WithDot({ text }: { text: string }) {
  if (!text.endsWith('.')) return text;
  const words = text.slice(0, -1).split(' ');
  const last = words.pop() ?? '';
  return (
    <>
      {words.length > 0 && `${words.join(' ')} `}
      <span className={styles.titleEnd}>
        {last}
        <span className="visually-hidden">.</span>
        <span className={styles.titleDot} aria-hidden="true" />
      </span>
    </>
  );
}

type Point = readonly [number, number];

/** A closed path through `points` with rounded corners (one radius, or one per corner). */
function rounded(points: readonly Point[], radius: number | readonly number[]): string {
  const at = (index: number) => points[(index + points.length) % points.length]!;
  const toward = (from: Point, to: Point, distance: number): Point => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const share = Math.min(distance, length / 2) / length;
    return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
  };
  const n = (value: number) => Number(value.toFixed(2));
  return (
    points
      .map((point, index) => {
        const r = typeof radius === 'number' ? radius : (radius[index] ?? 0);
        const [ax, ay] = toward(point, at(index - 1), r);
        const [bx, by] = toward(point, at(index + 1), r);
        return `${index === 0 ? 'M' : 'L'}${n(ax)} ${n(ay)}Q${point[0]} ${point[1]} ${n(bx)} ${n(by)}`;
      })
      .join('') + 'Z'
  );
}

/** A straight polygon. */
const poly = (points: readonly Point[]) => `M${points.map(([x, y]) => `${x} ${y}`).join('L')}Z`;

/*
 * The gift box's drawing (viewBox 0 0 100 90, the box's drawing area; one unit is 1% of its width),
 * a chunky, glossy box seen a little from above and from its right: a front face, a darker side
 * face going back up to the right (12 across and 11 up), a lid a little wider with its lighter
 * top face, a wide satin ribbon round it all (a cross on the lid) and a big bow (two puffy loops,
 * a knot and two tails) on the lid. Colours are the tone's custom properties (`--hi`, `--mid`, `--lo`,
 * `--deep`, `--rib*`), so a box changes colour with its class.
 */
const FRONT: Point[] = [[8, 37], [80, 37], [80, 88], [8, 88]];
const SIDE: Point[] = [[80, 37], [92, 26], [92, 77], [80, 88]];
const RIM: Point[] = [[8, 37], [80, 37], [92, 26], [20, 26]];
const HOLE: Point[] = [[10.5, 37], [78.5, 37], [89.5, 27.4], [21.5, 27.4]];
const LID_FRONT: Point[] = [[5, 27], [83, 27], [83, 41], [5, 41]];
const LID_SIDE: Point[] = [[83, 27], [95, 16], [95, 30], [83, 41]];
const LID_TOP: Point[] = [[5, 27], [83, 27], [95, 16], [17, 16]];
/** The ribbon: down the front (37–51), and round the sides at 35–65% of the depth. */
const RIB_FRONT: Point[] = [[37, 37], [51, 37], [51, 88], [37, 88]];
const RIB_SIDE: Point[] = [[84.2, 33.15], [87.8, 29.85], [87.8, 80.85], [84.2, 84.15]];
const RIB_LID_FRONT: Point[] = [[37, 27], [51, 27], [51, 41], [37, 41]];
const RIB_LID_SIDE: Point[] = [[87.2, 23.15], [90.8, 19.85], [90.8, 33.85], [87.2, 37.15]];
const RIB_TOP_DEEP: Point[] = [[37, 27], [51, 27], [63, 16], [49, 16]];
const RIB_TOP_ACROSS: Point[] = [[9.2, 23.15], [87.2, 23.15], [90.8, 19.85], [12.8, 19.85]];

type Stop = readonly [offset: number, colour: string, opacity?: number];

function Stops({ stops }: { stops: readonly Stop[] }) {
  return stops.map(([offset, colour, opacity], index) => (
    <stop key={index} offset={offset} style={{ stopColor: colour, stopOpacity: opacity ?? 1 }} />
  ));
}

/** One bow loop, drawn on the left (the right one is its mirror image). */
function Loop({ url }: { url: (name: string) => string }) {
  return (
    <>
      <path d="M50 21.5C46 10.5 38-4 26-5 13-6 5 4 8 13c3 9 24 12 42 9.5Z" fill={url('loop')} />
      <path d="M47 20.6C41 14.2 32 8 23.5 7.6 17 7.4 15.4 13 20 16.1 26 19.6 39 21.1 47 20.6Z" fill={url('loopIn')} />
      <path className={styles.sheen} d="M43 8.6C37 2.6 29-1.4 21.5-1.6" />
      <path className={styles.sheenSoft} d="M10 10.5c.3 2.4 1.5 4.2 3.6 5.6" />
    </>
  );
}

/**
 * The gift box: its opening (seen once the lid is off; behind the prize card), its body (in front
 * of the card) and its lid with the ribbon and the bow (it flies off), as three layers.
 */
function GiftArt() {
  const uid = `g${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const url = (name: string) => `url(#${uid}-${name})`;
  const linear = (name: string, stops: readonly Stop[], [x1, y1, x2, y2] = [0, 0, 0, 1]) => (
    <linearGradient id={`${uid}-${name}`} x1={x1} y1={y1} x2={x2} y2={y2}>
      <Stops stops={stops} />
    </linearGradient>
  );
  const radial = (name: string, stops: readonly Stop[], cx = 0.5, cy = 0.5, r = 0.5) => (
    <radialGradient id={`${uid}-${name}`} cx={cx} cy={cy} r={r}>
      <Stops stops={stops} />
    </radialGradient>
  );
  const satin: Stop[] = [
    [0, 'var(--rib-lo)'],
    [0.22, 'var(--rib)'],
    [0.42, 'var(--rib-hi)'],
    [0.6, 'var(--rib)'],
    [1, 'var(--rib-lo)'],
  ];

  return (
    <span className={styles.art}>
      <svg className={cx(styles.layer, styles.opening)} viewBox="0 0 100 90" aria-hidden="true" focusable="false">
        <defs>
          {linear('front', [[0, 'var(--mid)'], [1, 'var(--lo)']])}
          {linear('side', [[0, 'var(--lo)'], [1, 'var(--deep)']])}
          {linear('hole', [[0, 'var(--deep)'], [1, 'var(--abyss)']])}
          {linear('lidFront', [[0, 'var(--mid)'], [1, 'var(--lo)']])}
          {linear('top', [[0, 'var(--hi)'], [1, 'var(--mid)']], [0, 1, 1, 0])}
          {linear('gloss', [[0, '#fff', 0.42], [0.16, '#fff', 0.12], [0.5, '#fff', 0], [1, '#000', 0.1]], [0, 0, 1, 0])}
          {linear('shade', [[0, '#000', 0], [0.5, '#000', 0], [1, '#000', 0.2]])}
          {linear('cast', [[0, '#000', 0.28], [1, '#000', 0]])}
          {linear('satin', satin, [0, 0, 1, 0])}
          {linear('satinSide', [[0, 'var(--rib-lo)'], [1, 'var(--rib-dk)']])}
          {linear('satinTop', [[0, 'var(--rib-hi)'], [1, 'var(--rib)']], [0, 1, 1, 0])}
          {linear('tail', [[0, 'var(--rib)'], [0.55, 'var(--rib-lo)'], [1, 'var(--rib-dk)']])}
          {radial('loop', [[0, 'var(--rib-hi)'], [0.45, 'var(--rib)'], [1, 'var(--rib-lo)']], 0.4, 0.28, 0.8)}
          {linear('loopIn', [[0, 'var(--rib-dk)'], [1, 'var(--rib-lo)']], [0, 0, 0.4, 1])}
          {radial('knot', [[0, 'var(--rib-hi)'], [0.5, 'var(--rib)'], [1, 'var(--rib-lo)']], 0.38, 0.3, 0.75)}
          {radial('soft', [[0, '#000', 0.26], [1, '#000', 0]])}
        </defs>
        <path d={rounded(RIM, [1, 1, 1.5, 1.5])} fill="var(--mid)" />
        <path d={poly(HOLE)} fill={url('hole')} />
        <path className={styles.rimLight} d="M22 27.6H89" />
      </svg>

      <svg className={cx(styles.layer, styles.body)} viewBox="0 0 100 90" aria-hidden="true" focusable="false">
        <path className={styles.face} d={rounded(SIDE, [0.5, 1.5, 4, 1.5])} fill={url('side')} />
        <path d={poly(RIB_SIDE)} fill={url('satinSide')} />
        <path className={styles.face} d={rounded(FRONT, [1, 0.5, 1.5, 5])} fill={url('front')} />
        <path d={poly(RIB_FRONT)} fill={url('satin')} />
        <path d={rounded(FRONT, [1, 0.5, 1.5, 5])} fill={url('shade')} />
        <path d={rounded(FRONT, [1, 0.5, 1.5, 5])} fill={url('gloss')} />
        <path className={styles.edgeLight} d="M79.6 39v46" />
        <path className={styles.rimLight} d="M9 37.5H79.5" />
        <g className={styles.lidShade}>
          <path d="M8 41H80V47H8Z" fill={url('cast')} />
          <path d="M80 41 92 30v6L80 47Z" fill={url('cast')} />
        </g>
      </svg>

      <svg className={cx(styles.layer, styles.lid)} viewBox="0 0 100 90" aria-hidden="true" focusable="false">
        <path className={styles.face} d={rounded(LID_SIDE, [0.5, 1.5, 2.5, 1.5])} fill={url('side')} />
        <path d={poly(RIB_LID_SIDE)} fill={url('satinSide')} />
        <path className={styles.face} d={rounded(LID_FRONT, [1.5, 0.5, 1.5, 2.5])} fill={url('lidFront')} />
        <path d={poly(RIB_LID_FRONT)} fill={url('satin')} />
        <path d={rounded(LID_FRONT, [1.5, 0.5, 1.5, 2.5])} fill={url('gloss')} />
        <path className={styles.face} d={rounded(LID_TOP, [2, 0.5, 2, 2])} fill={url('top')} />
        <path d={poly(RIB_TOP_ACROSS)} fill={url('satinTop')} />
        <path d={poly(RIB_TOP_DEEP)} fill={url('satinTop')} />
        <path className={styles.specular} d="M7 27.6H82" />
        <path className={styles.specularSoft} d="M18.5 16.7H93" />

        {/* The bow: its shadow on the lid, the tails, the loops and the knot. */}
        <ellipse cx="51" cy="23.5" rx="27" ry="4.5" fill={url('soft')} />
        <path d="M46.5 22C43 28.5 38.5 34 32 40.5l5-.5 2.5 5C44.5 38 48.5 31 52 24Z" fill={url('tail')} />
        <path d="M53.5 22C57 28.8 61.5 34.6 68 41.2l-5-.4-2.4 4.8C55.5 38.6 51.5 31.3 48 24.2Z" fill={url('tail')} />
        <Loop url={url} />
        <g transform="matrix(-1 0 0 1 100 0)">
          <Loop url={url} />
        </g>
        <ellipse cx="50" cy="21.6" rx="6.6" ry="5.6" fill={url('knot')} />
        <path className={styles.knotFold} d="M46.3 18.7c1.4 2 1.6 4.7.4 6.9M53.5 18.7c-1.2 2.1-1.3 4.7-.3 6.9" />
        <path className={styles.sheen} d="M47.5 18.4c1.4-.9 3-1.1 4.6-.6" />
      </svg>
    </span>
  );
}

/**
 * The closing call to action: "Pick a box", a one-tap game straight on the white page.
 * "Pick a box." (the full stop is the green Batakaso dot), "One of them is yours.", and three
 * glossy 3D gift boxes in the brand's colours (GiftArt: fresh green with a navy ribbon, blue with a
 * soft grey ribbon, navy with a green ribbon; each with a big satin bow) that drop in and do one
 * quick shuffle (three swaps, about 1.3 s, arcing past each other); then they hop gently in turn.
 * Until a box is picked, "Rather talk right away? Book a meeting →" is there too.
 *
 * Picking a box (click, tap, Enter or Space): it jumps, its lid (with the ribbon and bow) pops off,
 * tilts to about -25deg, hangs a moment up and to the side and floats away; paper confetti bursts
 * out of the box over the screen (burstConfetti, stopped by "Shuffle again" and on unmount), light
 * rays and line-art fireworks go off and a prize card rises out of the box's opening ("You won" and
 * the prize), in front of the lid. A beat later the other two open the same way (smaller, no
 * confetti) and show their prizes, and "Spoiler: every box wins." follows with a big "Book a
 * meeting" (with fireworks), "Claim your prize — let's build your game." and "Shuffle again",
 * which closes the boxes and shuffles them again. The rules (shuffle and prizes)
 * are pure functions in game.ts.
 *
 * Accessibility: the boxes are buttons ("Box 1 of 3" …) in a group named "Pick a box", in their
 * shuffled order; after the pick each says its prize, focus moves to the result's heading and a
 * polite live region announces the outcome. Every phase has an h2. The heading, the boxes' row and
 * the bottom keep their sizes between phases (the other phase's text stays, unseen), so nothing
 * jumps. Reduced motion: no entrance, shuffle, hopping, flying lids, confetti or fireworks; a
 * pick shows the opened boxes and the result at once. The entrance replays like the other sections
 * (useEntryReplay), and scrolling back up past the section closes the boxes again.
 */
export function PlayCta() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const resultTitleRef = useRef<HTMLHeadingElement>(null);
  /** The box buttons, by slot (they never move in the DOM; see the shuffle). */
  const slotRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means no motion from then on.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [entry, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: START_LINE });

  const [random] = useState(() => createRandom((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0));
  /** Box ids by slot, left to right. */
  const [order, setOrder] = useState<number[]>(() => BOX_TONES.map((_, box) => box));
  const [phase, setPhase] = useState<Phase>('idle');
  const [pick, setPick] = useState<Pick | null>(null);
  const [shuffling, setShuffling] = useState(false);
  /** The boxes were closed by "Shuffle again" (their lids drop back on). */
  const [again, setAgain] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  /** A shuffle to run, after a delay (ms); a new object each time. */
  const [shuffleRequest, setShuffleRequest] = useState<{ delay: number } | null>(null);

  const pendingPath = useRef<number[][] | null>(null);
  /** The phase as last rendered, for the shuffle's timer. */
  const phaseRef = useRef<Phase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const animations = useRef<Animation[]>([]);
  const rowRef = useRef<HTMLDivElement>(null);
  const focusRow = useRef(false);

  const stopShuffle = (how: 'finish' | 'cancel') => {
    animations.current.forEach((animation) => animation[how]());
    animations.current = [];
  };

  /** The confetti of a pick: its timer, then its stop function (it removes its canvas). */
  const confettiTimer = useRef(0);
  const stopConfettiRef = useRef<(() => void) | null>(null);
  const stopConfetti = () => {
    window.clearTimeout(confettiTimer.current);
    stopConfettiRef.current?.();
    stopConfettiRef.current = null;
  };

  // The entrance plays: the boxes drop in, then shuffle; unless a box was picked already (before
  // the entrance started), then the entrance is simply over.
  useEffect(() => {
    if (entry !== 'playing') return;
    if (phaseRef.current === 'idle') setShuffleRequest({ delay: SHUFFLE_AT });
    else finishEntry();
  }, [entry, finishEntry]);

  // Scrolled back up past the section (a replay): the boxes close again, unseen.
  useEffect(() => {
    if (entry !== 'waiting') return;
    stopShuffle('cancel');
    stopConfetti();
    setShuffleRequest(null);
    setShuffling(false);
    setPhase('idle');
    setPick(null);
    setAgain(false);
    setAnnouncement('');
  }, [entry]);

  // A requested shuffle: the boxes take their new order at once (the DOM order), and the
  // animation (below) runs them there from where they were.
  useEffect(() => {
    if (!shuffleRequest) return;
    const timeoutId = window.setTimeout(() => {
      // Never under a pick.
      if (phaseRef.current !== 'idle') return;
      const swaps = shuffleSwaps(random);
      if (!stillForGood) setShuffling(true);
      setOrder((current) => {
        const path = shufflePath(current, swaps);
        if (!stillForGood) pendingPath.current = path;
        return path[path.length - 1]!;
      });
    }, shuffleRequest.delay);
    return () => window.clearTimeout(timeoutId);
  }, [shuffleRequest, random, stillForGood]);

  // The shuffle itself (Web Animations, in px measured from the layout, before it is painted). The
  // buttons are keyed by slot and never move in the DOM (a moved node would restart its CSS
  // animations: the drop-in, the lids): each slot takes its new box's colour at once and runs
  // that box's path, from where the box was to this slot.
  useLayoutEffect(() => {
    const path = pendingPath.current;
    if (!path) return;
    pendingPath.current = null;
    stopShuffle('cancel');
    const final = path[path.length - 1]!;
    const elements = final.map((_, slot) => slotRefs.current[slot]);
    const lefts = elements.map((element) => element?.getBoundingClientRect().left ?? 0);
    const pitch = lefts.length > 1 ? (lefts[lefts.length - 1]! - lefts[0]!) / (lefts.length - 1) : 0;
    const width = elements[0]?.offsetWidth ?? 100;
    const running = final.flatMap((box, finalSlot) => {
      const element = elements[finalSlot];
      if (!element || typeof element.animate !== 'function') return [];
      const frames = shuffleFrames(path, box).map((frame) => ({
        offset: frame.offset,
        transform: `translate(${((frame.slot - finalSlot) * pitch).toFixed(1)}px, ${(
          frame.arc * width * (frame.arc < 0 ? ARC_FRONT : ARC_BACK)
        ).toFixed(1)}px) scale(${(1 - frame.arc * ARC_SCALE).toFixed(3)})`,
        zIndex: frame.arc < 0 ? 3 : frame.arc > 0 ? 1 : 2,
      }));
      return [element.animate(frames, { duration: SWAPS * SWAP_MS, easing: 'linear' })];
    });
    animations.current = running;
    Promise.all(running.map((animation) => animation.finished)).then(
      () => {
        setShuffling(false);
        finishEntry();
      },
      () => undefined,
    );
  }, [order, finishEntry]);

  // Never left running on unmount.
  useEffect(
    () => () => {
      stopShuffle('cancel');
      stopConfetti();
    },
    [],
  );

  // Focus: the result's heading after a pick; the boxes' row after "Shuffle again" (not a box:
  // the shuffle moves them; Tab then reaches box 1).
  useEffect(() => {
    if (phase === 'picked') resultTitleRef.current?.focus({ preventScroll: true });
    if (phase === 'idle' && focusRow.current) {
      focusRow.current = false;
      rowRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  const pickBox = (slot: number) => {
    if (phase !== 'idle') return;
    // Picked mid-shuffle: the shuffle snaps to its end (the boxes are where the DOM has them).
    stopShuffle('finish');
    setShuffleRequest(null);
    setShuffling(false);
    const prizes = assignPrizes(random, slot, playCta.prizes.length);
    setPick({ slot, prizes });
    setPhase('picked');
    setAgain(false);
    setAnnouncement(playCta.announce(playCta.prizes[prizes[slot]!]!.title));
    finishEntry();
    // As the lid pops off, confetti bursts out of the box's opening (never under reduced motion).
    stopConfetti();
    if (!stillForGood) {
      confettiTimer.current = window.setTimeout(() => {
        const art = slotRefs.current[slot]?.querySelector(`.${CSS.escape(styles.art ?? '')}`);
        if (!art) return;
        const rect = art.getBoundingClientRect();
        stopConfettiRef.current = burstConfetti(
          { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.33 },
          CONFETTI_COLOURS,
          { count: 120, power: 0.7, cannons: false },
        );
      }, CONFETTI_AT);
    }
  };

  const shuffleAgain = () => {
    stopConfetti();
    focusRow.current = true;
    setPhase('idle');
    setPick(null);
    setAnnouncement('');
    setAgain(!stillForGood);
    setShuffleRequest({ delay: stillForGood ? 0 : AGAIN_AT });
  };

  const at = (index: number) => ({ '--i': index }) as CSSProperties;
  const titleWords = playCta.title.slice(0, -1).split(' ');
  const { result, talk } = playCta;
  const picked = phase === 'picked';

  // The start screen's headline: words that rise in, the last with the dot as its full stop.
  const idleTitle: ReactNode = titleWords.map((word, index) =>
    index < titleWords.length - 1 ? (
      <span key={index}>
        <span className={cx(styles.titleWord, styles.fadeUp)} style={at(index)}>
          {word}
        </span>{' '}
      </span>
    ) : (
      <span key={index} className={styles.titleEnd}>
        <span className={cx(styles.titleWord, styles.fadeUp)} style={at(index)}>
          {word}
        </span>
        <span className="visually-hidden">.</span>
        <span className={styles.titleDot} aria-hidden="true" />
      </span>
    ),
  );

  return (
    <section
      ref={sectionRef}
      id={playCta.id}
      className={cx(
        styles.cta,
        entry !== 'done' && styles.motion,
        entry !== 'waiting' && styles.on,
        styles[PHASE_CLASS[phase]],
        shuffling && styles.isShuffling,
        again && styles.isAgain,
      )}
      aria-labelledby={titleId}
    >
      <Container>
        <div className={styles.card}>
          <div className={styles.glow} aria-hidden="true" />

          {/* The heading: the start screen's and the result's share one cell, so it keeps its
              height; the one not in use stays, unseen and hidden from assistive technology. */}
          <div className={styles.head}>
            <div className={styles.headIdle} aria-hidden={picked || undefined}>
              {picked ? (
                <p className={styles.title}>{idleTitle}</p>
              ) : (
                <h2 id={titleId} className={styles.title}>
                  {idleTitle}
                </h2>
              )}
              <p className={cx(styles.subline, styles.fadeUp)} style={at(titleWords.length)}>
                {playCta.subline}
              </p>
            </div>
            <div className={styles.headResult} aria-hidden={picked ? undefined : true}>
              {picked ? (
                <h2 id={titleId} ref={resultTitleRef} tabIndex={-1} className={styles.resultTitle}>
                  <WithDot text={result.title} />
                </h2>
              ) : (
                <p className={styles.resultTitle}>
                  <WithDot text={result.title} />
                </p>
              )}
              <p className={styles.resultBody}>{result.body}</p>
            </div>
          </div>

          <div className={styles.row} role="group" aria-label={playCta.boxesLabel}>
            <div ref={rowRef} className={styles.rowInner} tabIndex={-1}>
              {order.map((box, slot) => {
                const isPick = pick?.slot === slot;
                const prizeIndex = pick?.prizes[slot];
                const prize = prizeIndex === undefined ? undefined : playCta.prizes[prizeIndex];
                return (
                  <button
                    key={slot}
                    ref={(element) => {
                      slotRefs.current[slot] = element;
                    }}
                    type="button"
                    data-slot={slot}
                    className={cx(styles.box, styles[BOX_TONES[box]!], isPick && styles.chosen, pick && !isPick && styles.other)}
                    style={{ '--slot': slot, '--dir': slot === 0 ? -1 : 1 } as CSSProperties}
                    aria-label={
                      prize
                        ? playCta.boxOpenedLabel(slot, BOX_COUNT, prize.title, isPick)
                        : playCta.boxLabel(slot, BOX_COUNT)
                    }
                    disabled={picked}
                    onClick={() => pickBox(slot)}
                  >
                    <span className={styles.shadow} aria-hidden="true" />
                    <span className={styles.bob} aria-hidden="true">
                      <span className={styles.jump}>
                        {isPick && <span className={styles.rays} />}
                        {prize && (
                          <span className={cx(styles.prize, isPick ? styles.prizeWon : styles.prizeTag)}>
                            {isPick && <span className={styles.prizeLabel}>{result.won}</span>}
                            <span className={cx(styles.prizeTitle, !isPick && styles.wideOnly)}>{prize.title}</span>
                            {!isPick && <span className={cx(styles.prizeTitle, styles.narrowOnly)}>{prize.short}</span>}
                          </span>
                        )}
                        <GiftArt />
                        {isPick && (
                          <svg className={styles.pickBursts} viewBox="-120 -130 240 200" focusable="false">
                            {PICK_BURSTS.map((burst, index) => (
                              <Burst
                                key={index}
                                x={burst.x}
                                y={burst.y}
                                r={burst.r}
                                colours={burst.colours}
                                className={styles.pickBurst}
                                style={{ '--d': `${burst.delay}ms` } as CSSProperties}
                              />
                            ))}
                          </svg>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* The bottom: the link before the pick, the call to action after it (one cell). */}
          <div className={styles.foot}>
            <p className={cx(styles.talk, styles.fadeUp)} style={at(titleWords.length + 1)} aria-hidden={picked || undefined}>
              {talk.lead}{' '}
              <a href={talk.href} className={styles.talkLink} tabIndex={picked ? -1 : undefined}>
                {talk.label}
                <span aria-hidden="true"> →</span>
              </a>
            </p>
            <div className={styles.claim} aria-hidden={picked ? undefined : true} inert={!picked}>
              <div className={styles.bookWrap}>
                <svg className={styles.fireworks} viewBox="-260 -140 520 280" aria-hidden="true" focusable="false">
                  {picked &&
                    BOOK_BURSTS.map((burst, index) => (
                      <Burst
                        key={index}
                        x={burst.x}
                        y={burst.y}
                        r={burst.r}
                        colours={burst.colours}
                        className={styles.bookBurst}
                        style={{ '--d': `${burst.delay}ms` } as CSSProperties}
                      />
                    ))}
                </svg>
                <Button href={result.bookHref} size="lg" icon={<ArrowRightIcon />} className={styles.bookButton}>
                  {result.book}
                </Button>
              </div>
              <p className={styles.claimLine}>{result.claim}</p>
              <button type="button" className={styles.again} onClick={shuffleAgain}>
                {result.again}
              </button>
            </div>
          </div>
        </div>
      </Container>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
