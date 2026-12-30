import { useEffect, useRef, useState, type ReactNode } from 'react';
import blankCard from '../../../assets/fresh-market/day-blank.webp';
import freshMarketMark from '../../../assets/fresh-market/fresh-market-white.webp';
import gift from '../../../assets/fresh-market/gift.webp';
import goldBottomLeft from '../../../assets/fresh-market/gold-bottom-left.webp';
import goldRight from '../../../assets/fresh-market/gold-right.webp';
import goldTopLeft from '../../../assets/fresh-market/gold-top-left.webp';
import startScreen from '../../../assets/fresh-market/start-screen.webp';
import tree from '../../../assets/fresh-market/tree.webp';
import { findCampaign } from '../../../content/campaigns';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { cx } from '../../../lib/cx';
import type { CSSVariables } from '../../../lib/cssVars';
import styles from './freshMarket.module.css';
import type { CampaignKit } from './types';

/*
 * 24 Days of Christmas (Fresh Market): an advent calendar. The owner's mock-ups of 2026-12-30
 * for its five sections, and the campaign's own artwork (src/assets/fresh-market/, converted
 * from the owner's files in public/):
 *  - the first screen: the campaign's green with its gold light in three corners, which sways,
 *    and a field of sparkles over it (SparkleField); the game on two phones (its start screen
 *    and its calendar) among gifts;
 *  - 01: the tree of prizes;
 *  - 02: a gift and a day's card;
 *  - 03: the calendar itself, to open: tap a gift and that day's card swings open beside it;
 *  - 04: the figures alone (the kit's `results: 'plain'`).
 * A first version of every section (owner: "start with the skeleton"); each is to be refined.
 * TODO(owner): the prize cards show partners' names and logos (TUI, Fun Miles and others):
 * confirm that they may appear on this site.
 */

/** The campaign itself, for the names of its four steps. */
const OWN = findCampaign('fresh-market');

const pictures = (files: Record<string, string>) =>
  Object.keys(files)
    .sort()
    .map((key) => files[key] ?? '');

/** The 24 days' cards (the door open on the day's prize) and the prizes alone, day 1 first. */
const CARDS = pictures(import.meta.glob<string>('../../../assets/fresh-market/day-[0-9]*.webp', { eager: true, import: 'default' }));
const THUMBS = pictures(import.meta.glob<string>('../../../assets/fresh-market/thumb-*.webp', { eager: true, import: 'default' }));

/** What each day's card says, for those who cannot see it (the cards' own words). */
const PRIZES = [
  'Win 5,000 Fun Miles',
  'DA giftset (value XCG 50)',
  'Fresh Market giftcard (value XCG 200)',
  'Wine & Cheese giftpack (value XCG 150)',
  'Family game from Top1Toys',
  'Fresh Market giftcard (value XCG 100)',
  'Yamin Gift Package',
  '5x meal vouchers from the Fresh Café',
  'Pearle Vision gift voucher (value XCG 50)',
  'A head spa treatment',
  'A lash lift treatment',
  'Win a brand-new coffee machine',
  'XCG 10 off instant voucher with your purchase of XCG 75 or more in store',
  'Win a BeautyX gift voucher',
  'Win an Uw Slager meat package (value XCG 100)',
  'Win a voucher (value XCG 250)',
  'Win a liquor basket',
  'Win a brand new Airfryer',
  'Win a Mediterraneo dinner voucher',
  'Wild Fork Package valued at $200',
  'Win a Rowenta vacuum cleaner',
  'Win a tablet',
  'Win a BBQ grill',
  'Grand prize: win a TUI voucher (value XCG 2,000)',
] as const;

const DAYS = PRIZES.map((prize, index) => ({ day: index + 1, prize, card: CARDS[index] ?? '', thumb: THUMBS[index] ?? '' }));

/* ---------- The first screen's lights ---------- */

type Point = readonly [number, number];

/**
 * The streams of light, as curves from one point through a bend to another (fractions of the
 * box): out of the top left corner, down the right edge, and along the bottom left, where the
 * artwork's gold light is. `sway`: how far the bend wanders; `pace`: how fast.
 */
const STREAMS: readonly { from: Point; bend: Point; to: Point; sway: number; pace: number; phase: number }[] = [
  { from: [-0.03, 0.3], bend: [0.05, 0.07], to: [0.21, -0.03], sway: 0.045, pace: 0.5, phase: 0 },
  { from: [1.03, 0.08], bend: [0.97, 0.36], to: [0.86, 0.52], sway: 0.04, pace: 0.42, phase: 2.1 },
  { from: [-0.03, 0.7], bend: [0.05, 0.92], to: [0.18, 1.03], sway: 0.045, pace: 0.46, phase: 4.2 },
];

/** Sparkles riding each stream, and loose ones drifting over the whole screen. */
const RIDERS = 22;
const DUST = 34;

/** A repeatable random number in 0 … 1 from a seed (the sparkles' places do not change per visit). */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/**
 * The first screen's moving light, drawn on a canvas over the campaign's green: three streams
 * of gold that wave slowly (each drawn twice, a little out of step, so they weave), sparkles
 * that ride along them and twinkle, and gold dust drifting up over the whole screen. It runs
 * only while it is on screen. Reduced motion: one still frame.
 */
function SparkleField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const random = seeded(24);
    const riders = STREAMS.flatMap((_, stream) =>
      Array.from({ length: RIDERS }, () => ({
        stream,
        at: random(),
        speed: 0.012 + random() * 0.03,
        off: (random() - 0.5) * 2,
        size: 0.7 + random() * 1.9,
        beat: 1.2 + random() * 2.6,
        phase: random() * Math.PI * 2,
      })),
    );
    const dust = Array.from({ length: DUST }, () => ({
      x: random(),
      y: random(),
      rise: 0.004 + random() * 0.012,
      drift: 0.01 + random() * 0.02,
      size: 0.5 + random() * 1.3,
      beat: 0.6 + random() * 1.8,
      phase: random() * Math.PI * 2,
    }));

    let width = 0;
    let height = 0;
    const density = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
    };

    /** A stream's three points at time `t` (seconds), in pixels; `lag` puts its echo out of step. */
    const curve = (index: number, t: number, lag = 0) => {
      const stream = STREAMS[index];
      if (!stream) return null;
      const a = t * stream.pace + stream.phase + lag;
      const px = (point: Point, dx = 0, dy = 0) => [(point[0] + dx) * width, (point[1] + dy) * height] as const;
      return {
        from: px(stream.from),
        bend: px(stream.bend, Math.sin(a) * stream.sway, Math.cos(a * 0.8) * stream.sway),
        to: px(stream.to, Math.sin(a * 1.3 + 1) * stream.sway * 0.6, Math.cos(a * 1.1 + 2) * stream.sway * 0.6),
      };
    };

    const star = (x: number, y: number, size: number, glow: number) => {
      context.globalAlpha = glow;
      context.beginPath();
      context.arc(x, y, size * (0.55 + glow * 0.6), 0, Math.PI * 2);
      context.fill();
      if (size > 1.5 && glow > 0.35) {
        const ray = size * 4.5 * glow;
        context.globalAlpha = glow * 0.8;
        context.lineWidth = Math.max(0.6, size * 0.35);
        context.beginPath();
        context.moveTo(x - ray, y);
        context.lineTo(x + ray, y);
        context.moveTo(x, y - ray);
        context.lineTo(x, y + ray);
        context.stroke();
      }
    };

    const draw = (t: number) => {
      const unit = Math.max(0.6, Math.min(width, height) / 800);
      context.setTransform(density, 0, 0, density, 0, 0);
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';
      context.lineCap = 'round';

      // The streams: a wide soft glow, a narrower one, a bright thread; then their echo.
      for (let index = 0; index < STREAMS.length; index += 1) {
        for (const [lag, strength] of [
          [0, 1],
          [1.7, 0.55],
        ] as const) {
          const points = curve(index, t, lag);
          if (!points) continue;
          const light = context.createLinearGradient(points.from[0], points.from[1], points.to[0], points.to[1]);
          light.addColorStop(0, 'rgb(255 176 40 / 0)');
          light.addColorStop(0.3, 'rgb(255 184 52 / 1)');
          light.addColorStop(0.65, 'rgb(255 236 170 / 1)');
          light.addColorStop(1, 'rgb(255 200 80 / 0)');
          context.strokeStyle = light;
          for (const [line, alpha] of [
            [30, 0.05],
            [11, 0.09],
            [2.2, 0.5],
          ] as const) {
            context.globalAlpha = alpha * strength;
            context.lineWidth = line * unit;
            context.beginPath();
            context.moveTo(points.from[0], points.from[1]);
            context.quadraticCurveTo(points.bend[0], points.bend[1], points.to[0], points.to[1]);
            context.stroke();
          }
        }
      }

      context.fillStyle = '#fff1c2';
      context.strokeStyle = '#ffe9a8';

      // The sparkles on the streams: each moves along its curve, a little beside it, and twinkles.
      for (const rider of riders) {
        const points = curve(rider.stream, t);
        if (!points) continue;
        const u = (rider.at + t * rider.speed) % 1;
        const v = 1 - u;
        const x = v * v * points.from[0] + 2 * v * u * points.bend[0] + u * u * points.to[0];
        const y = v * v * points.from[1] + 2 * v * u * points.bend[1] + u * u * points.to[1];
        // Beside the curve: along its normal.
        const dx = 2 * v * (points.bend[0] - points.from[0]) + 2 * u * (points.to[0] - points.bend[0]);
        const dy = 2 * v * (points.bend[1] - points.from[1]) + 2 * u * (points.to[1] - points.bend[1]);
        const length = Math.hypot(dx, dy) || 1;
        const beside = rider.off * 46 * unit * (0.6 + 0.4 * Math.sin(t * 0.7 + rider.phase));
        const glow = (0.5 + 0.5 * Math.sin(t * rider.beat + rider.phase)) ** 3 * Math.sin(Math.PI * u);
        if (glow > 0.02) star(x + (-dy / length) * beside, y + (dx / length) * beside, rider.size * unit, glow);
      }

      // Gold dust over the whole screen, drifting up.
      for (const mote of dust) {
        const y = (((mote.y - t * mote.rise) % 1) + 1) % 1;
        const x = mote.x + Math.sin(t * 0.3 + mote.phase) * mote.drift;
        const glow = (0.5 + 0.5 * Math.sin(t * mote.beat + mote.phase)) ** 2 * 0.55 * Math.sin(Math.PI * y);
        if (glow > 0.02) star(x * width, y * height, mote.size * unit, glow);
      }
      context.globalAlpha = 1;
    };

    const sized = new ResizeObserver(() => {
      resize();
      if (reducedMotion) draw(3);
    });
    sized.observe(canvas);
    resize();

    if (reducedMotion) {
      draw(3);
      return () => sized.disconnect();
    }

    let frame = 0;
    let seen = true;
    const tick = (now: number) => {
      draw(now / 1000);
      frame = seen ? requestAnimationFrame(tick) : 0;
    };
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry?.isIntersecting ?? true;
      if (seen && !frame) frame = requestAnimationFrame(tick);
    });
    watcher.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sized.disconnect();
    };
  }, [reducedMotion]);

  return <canvas ref={ref} className={className} />;
}

/* ---------- The game's calendar ---------- */

/** Time left until midnight here, as the game counts it down: "14:32:21". */
function untilMidnight(): string {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const seconds = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const two = (value: number) => String(value).padStart(2, '0');
  return `${two(Math.floor(seconds / 3600))}:${two(Math.floor((seconds % 3600) / 60))}:${two(seconds % 60)}`;
}

/** The countdown to the next gift (the game unlocks one every midnight), ticking. */
function NextGift() {
  const [left, setLeft] = useState(untilMidnight);
  useEffect(() => {
    const timer = window.setInterval(() => setLeft(untilMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <p className={styles.next}>
      Next gift in <b>{left}</b>
    </p>
  );
}

/**
 * The calendar on a phone's screen: the store's mark, the 24 days in four columns (a wrapped
 * gift, or the day's prize once it is opened) and a line under them. With `onOpen` the days are
 * buttons; without it the calendar is a picture.
 */
function Calendar({
  opened,
  current = null,
  onOpen,
  foot,
}: {
  opened: ReadonlySet<number>;
  /** The day whose card is shown. */
  current?: number | null;
  onOpen?: (day: number) => void;
  foot?: ReactNode;
}) {
  return (
    <div className={styles.calendar}>
      <img className={styles.calendarMark} src={freshMarketMark} alt="" width={640} height={258} decoding="async" />
      <div className={styles.days}>
        {DAYS.map(({ day, prize, thumb }) => {
          const open = opened.has(day);
          const face = (
            <>
              <span className={styles.dayNumber}>{day}</span>
              {open ? (
                <>
                  <img className={styles.dayPrize} src={thumb} alt="" width={260} height={165} loading="lazy" decoding="async" />
                  <span className={styles.dayCheck} />
                </>
              ) : (
                <img className={styles.dayGift} src={gift} alt="" width={760} height={635} loading="lazy" decoding="async" />
              )}
            </>
          );
          return onOpen ? (
            <button
              key={day}
              type="button"
              className={styles.day}
              data-open={open || undefined}
              data-current={current === day || undefined}
              aria-pressed={current === day}
              aria-label={open ? `Day ${day}: ${prize}` : `Open day ${day}`}
              onClick={() => onOpen(day)}
            >
              {face}
            </button>
          ) : (
            <span key={day} className={styles.day} data-open={open || undefined}>
              {face}
            </span>
          );
        })}
      </div>
      {foot}
    </div>
  );
}

/** A phone: a silver frame, the island, a screen with the campaign's green behind what it shows. */
function Phone({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cx(styles.phone, className)}>
      <span className={styles.island} />
      <div className={styles.screen}>{children}</div>
    </div>
  );
}

/** The days already opened on the first screen's calendar: up to the 19th, as in the mock-up. */
const SHOWN_OPEN: ReadonlySet<number> = new Set(Array.from({ length: 19 }, (_, index) => index + 1));

/**
 * The first screen's picture (decorative; the page hides it from assistive technology): the
 * gold light in three corners, swaying; the sparkles; a darker floor; and on it the game on two
 * phones (the start screen, the calendar) between two gifts.
 */
function Backdrop() {
  return (
    <div className={styles.hero}>
      <SparkleField className={styles.sparkles} />
      <img className={cx(styles.gold, styles.goldTopLeft)} src={goldTopLeft} alt="" width={470} height={360} decoding="async" />
      <img className={cx(styles.gold, styles.goldRight)} src={goldRight} alt="" width={322} height={480} decoding="async" />
      <img className={cx(styles.gold, styles.goldBottomLeft)} src={goldBottomLeft} alt="" width={560} height={332} decoding="async" />
      <span className={styles.heroFloor} />
      <div className={styles.shot}>
        <img className={cx(styles.shotGift, styles.shotGiftLeft)} src={gift} alt="" width={760} height={635} decoding="async" />
        <img className={cx(styles.shotGift, styles.shotGiftRight)} src={gift} alt="" width={760} height={635} decoding="async" />
        <Phone className={cx(styles.shotPhone, styles.shotPhoneA)}>
          <img className={styles.still} src={startScreen} alt="" width={720} height={1280} decoding="async" />
        </Phone>
        <Phone className={cx(styles.shotPhone, styles.shotPhoneB)}>
          <Calendar opened={SHOWN_OPEN} foot={<p className={styles.next}>A new gift every midnight</p>} />
        </Phone>
      </div>
    </div>
  );
}

/* ---------- 01: the tree of prizes ---------- */

/** Where the tree's lights twinkle: across and down the tree (%), and when (s). */
const TWINKLES: readonly (readonly [number, number, number])[] = [
  [50, 6, 0],
  [38, 22, 1.1],
  [64, 27, 0.4],
  [30, 41, 1.7],
  [71, 44, 0.8],
  [47, 52, 2.2],
  [22, 62, 0.2],
  [79, 63, 1.4],
  [56, 71, 0.6],
  [16, 82, 1.9],
  [85, 83, 1],
  [41, 88, 2.5],
];

/** 01's scene, in the room right of the text: the tree of prizes under the gold light, twinkling. */
function Scene() {
  return (
    <div className={styles.scene}>
      <img className={cx(styles.gold, styles.sceneGold)} src={goldRight} alt="" width={322} height={480} loading="lazy" decoding="async" />
      <div className={styles.treeBox}>
        <img className={styles.tree} src={tree} alt="" width={900} height={1416} loading="lazy" decoding="async" />
        {TWINKLES.map(([x, y, delay]) => (
          <span key={`${x}-${y}`} className={styles.twinkle} style={{ left: `${x}%`, top: `${y}%`, '--delay': `${delay}s` } as CSSVariables} />
        ))}
      </div>
    </div>
  );
}

/* ---------- 02: a gift and a day's card ---------- */

/** 02's picture: the third day's card standing behind a wrapped gift. */
function Sketch({ className }: { className?: string }) {
  return (
    <div className={cx(className, styles.idea)}>
      <div className={styles.ideaBox}>
        <img className={styles.ideaCard} src={CARDS[2]} alt="" width={720} height={900} loading="lazy" decoding="async" />
        <img className={styles.ideaGift} src={gift} alt="" width={760} height={635} loading="lazy" decoding="async" />
      </div>
    </div>
  );
}

/* ---------- 03: the steps, and the calendar to open ---------- */

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The four steps' pictures, in order: a gift, a basket, a ticket, a cup. */
const STEP_ICONS = [
  <>
    <path {...stroke} d="M6 20h36v8H6zM9 28h30v15H9zM24 20v23M24 20c-3-9-13-9-12-3 1 4 8 3 12 3zm0 0c3-9 13-9 12-3-1 4-8 3-12 3z" />
  </>,
  <>
    <path {...stroke} d="M5 20h38l-5 22H10zM15 20l7-13M33 20l-7-13M17 27v9M24 27v9M31 27v9" />
  </>,
  <>
    <path {...stroke} d="M7 30l27-17 3 4a4 4 0 0 0 6 4l3 5-27 17-3-4a4 4 0 0 0-6-4z" />
    <path {...stroke} d="M30 22l1 2M33 27l1 2M36 32l1 2" />
  </>,
  <>
    <path {...stroke} d="M14 7h20v12a10 10 0 0 1-20 0zM14 11H7c0 7 3 10 8 11M34 11h7c0 7-3 10-8 11M24 29v8M16 42h16M19 37h10" />
    <path fill="currentColor" d="M24 11.5l1.7 3.4 3.8.6-2.7 2.7.6 3.8-3.4-1.8-3.4 1.8.6-3.8-2.7-2.7 3.8-.6z" />
  </>,
];

/** 03, under the copy: the game's four steps in a row, each under its picture. */
function Steps() {
  const steps = OWN?.gameplay.steps ?? [];
  return (
    <ol className={styles.steps} role="list">
      {steps.map((step, index) => (
        <li key={step.title}>
          <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
            {STEP_ICONS[index]}
          </svg>
          <span>{step.title}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * 03's game: the calendar on a phone, to open. Tap a gift: it is unwrapped on the calendar and
 * the day's card swings open beside the phone (over it on a narrow screen; a tap on the card
 * puts it away again). Every day can be opened, in any order: it shows the game, it is not the
 * game's own rule of one gift a day.
 */
function Stage() {
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set());
  const [current, setCurrent] = useState<number | null>(null);
  const shown = current === null ? null : DAYS[current - 1];

  const open = (day: number) => {
    setOpened((days) => new Set(days).add(day));
    setCurrent(day);
  };

  return (
    <div className={styles.stage} data-open={shown ? true : undefined}>
      <div className={styles.stageRow}>
        <Phone className={styles.stagePhone}>
          <Calendar opened={opened} current={current} onOpen={open} foot={<NextGift />} />
        </Phone>
        <button
          type="button"
          className={styles.card}
          disabled={!shown}
          aria-label={shown ? `Day ${shown.day}: ${shown.prize}. Put the card away` : undefined}
          onClick={() => setCurrent(null)}
        >
          <img className={styles.cardBlank} src={blankCard} alt="" width={720} height={900} loading="lazy" decoding="async" />
          {shown ? (
            <img key={shown.day} className={styles.cardFace} src={shown.card} alt="" width={720} height={900} decoding="async" />
          ) : (
            <span className={styles.cardHint}>
              Tap a gift
              <br />
              to open it
            </span>
          )}
        </button>
      </div>
      <p className={styles.stageHint}>
        {opened.size === 0 ? 'Tap a gift to open it' : `${opened.size} of ${DAYS.length} opened`}
        {opened.size > 0 && (
          <button
            type="button"
            className={styles.again}
            onClick={() => {
              setOpened(new Set());
              setCurrent(null);
            }}
          >
            Wrap them again
          </button>
        )}
      </p>
      <p className="visually-hidden" aria-live="polite">
        {shown ? `Day ${shown.day}: ${shown.prize}` : ''}
      </p>
    </div>
  );
}

/** 04's icon: a wrapped gift. */
function GiftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path
        fill="none"
        stroke="#0a0a0a"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 20h36v8H6zM9 28h30v15H9zM24 20v23M24 20c-3-9-13-9-12-3 1 4 8 3 12 3zm0 0c3-9 13-9 12-3-1 4-8 3-12 3z"
      />
    </svg>
  );
}

/**
 * 24 Days of Christmas (Fresh Market): the whole first screen is the campaign's green and gold
 * (no board, bulbs or ring), its facts in a line under the copy; 01 is the tree of prizes on
 * the same green; 03 is the calendar to open, with the game's four steps; 04 shows the figures
 * alone.
 */
export const freshMarketKit: CampaignKit = {
  banner: 'full',
  lights: false,
  ring: false,
  facts: 'line',
  Backdrop,
  Scene,
  scene: 'framed',
  mark: 'score',
  Sketch,
  stops: [],
  GameplayAside: Steps,
  GameplayStage: Stage,
  ResultsIcon: GiftIcon,
  results: 'plain',
};
