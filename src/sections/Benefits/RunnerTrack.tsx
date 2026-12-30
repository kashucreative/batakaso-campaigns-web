import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  benefitsAccentWords,
  benefitsPhoneLines,
  benefitsSentence,
  benefitsTrack,
  withoutBlankEnds,
  type TrackMove,
  type TrackStep,
} from '../../content/benefits';
import { useInView } from '../../hooks/useInView';
import { cx } from '../../lib/cx';
import styles from './RunnerTrack.module.css';
import { useEntryReplay } from '../../hooks/useEntryReplay';

/*
 * The sentence on a track (benefitsTrack). Its word groups float at two heights, high and low,
 * with short plain lines where there are no words, and a line-art runner crosses it on its own:
 * he runs on the lines, hangs under words hand over hand (monkey bars), clears words in one arc
 * or runs along their tops, and finishes past the flag on the right, where small line-art
 * fireworks go off. Each word starts switched off (a dark neon tube) and lights up as the runner
 * reaches it. One row, edge to edge of the page container, the words as big as that allows; on
 * phones (see COMPACT_BELOW) the sentence is a few big lines instead (benefitsPhoneLines), which
 * the runner comes down (buildStairsGeometry). The row's layout is only ever
 * asked for one row; the code for several rows (splitRows, the leaps between rows in buildRun,
 * the per-row offsets) is kept but unused.
 *
 * Everything is laid out once per width (and again when a font load completes); each frame only
 * writes SVG attributes and classes (no React state). It plays each time the track is scrolled
 * into from above (see useEntryReplay), but not before `hold` is released (the section's board
 * and pillars have finished), and pauses while off screen; if it leaves through the
 * top while running, it is finished. Reduced motion (`still`) and print: all words lit, the
 * runner standing at the finish, no fireworks. The drawing is hidden from assistive technology,
 * which reads the sentence once, whole.
 */

/** The font the words are drawn and measured in (keep in step with `.words` in the CSS). */
const WORD_FONT = '"Plus Jakarta Sans", "Inter", system-ui, sans-serif';
const WORD_WEIGHT = 800;

/** The size the drawing's px constants below are tuned at: words 26px, runner scale 1.5. */
const BASE_FONT = 26;
const TUNED_FIGURE = 1.5;
/** The words are as big as one row allows, up to this (px). */
const MAX_FONT = 52;
/**
 * Below this viewport width (px), phones: the big lines (buildStairsGeometry). The row's own
 * phone layout is kept as its fallback: the blank lines at either end are left out (the runner
 * starts hanging under the first words and finishes on top of the full stop), and the runner
 * is capped to the words' size. There is no smallest word size: the row always fits.
 */
const COMPACT_BELOW = 600;
/** Phones: the hanging runner is at most this many cap heights tall. */
const COMPACT_HANG_CAPS = 2.4;
// Horizontal sizes in em of the word size (the minimum: rows that have room spread them out).
/** Room on either side of a word group. */
const PAD = 0.15;
/** The gap between steps (groups that read on, at one height and move, get a word space). */
const GAP = 1.6;
/** A blank line's length; the last (finish) one is longer (the flag and the fireworks). */
const BLANK = 1.7;
const FINISH_BLANK = 2.8;
/** The least drop from the high level to the low one. */
const MIN_DROP = 1;

/**
 * The runner's size: his scale at the base word size (26px). He grows with the square root of
 * the word size (at 1440, words about 37px: scale about 1.5, as in the earlier versions), and
 * his stroke, hang depth, jumps and clearances follow him. Lower it for a smaller runner.
 */
const RUNNER_SCALE = 1.25;

/** Vertical space between rows, and above and below the drawing (px at the tuned size). */
const ROW_GAP = 10;
const MARGIN = 4;
/** Between a hanging runner's feet and the top of the low words (px at the tuned size). */
const LOW_CLEARANCE = 12;
/** How far the runner's feet clear words he jumps over (px at the tuned size). */
const JUMP_CLEARANCE = 10;
/** The platform lines' stroke (px at the tuned size). */
const LINE_WIDTH = 2.5;

/** When the runner arrives at the finish (s), whatever the width; the cheer follows. */
const ARRIVE_AT = 6.9;
const MIN_SPEED = 20;
const MAX_SPEED = 420;
/** Hanging is slower than running. */
const HANG_PACE = 0.85;
/** Arms up at the finish, then standing (s). */
const CHEER_TIME = 0.9;

/** Where the runner arrives on a step and leaves it, from its ends (px at the tuned size). */
const TOP_IN = 12;
const TOP_OUT = 5;
const HANG_IN = 10;
const HANG_IN_FROM_ABOVE = 3;
const HANG_OUT = 10;
/** How far off the sides the runner is when he wraps to the next row (px at the tuned size). */
const OFFSTAGE = 40;

/** Radians of the running cycle per px run (at the tuned size): a stride about every 70px. */
const STRIDE = 1 / 11;
/** Radians of the hanging cycle per px: a new grip about every 38px. */
const HANG_STRIDE = 1 / 12;

// The figure, feet at (0, 0): hip, shoulder and head heights, limb lengths.
const HIP = -12;
const SHOULDER = -21;
const HEAD = -27;
const HEAD_RADIUS = 4.5;
const THIGH = 6.5;
const SHIN = 6.5;
const UPPER_ARM = 5.5;
const FOREARM = 5;
/** Hanging: from the feet up to what the hands hold. */
const HANG_DROP = 37;
/** Hanging: how far the hands reach ahead of and behind the shoulders. */
const HANG_REACH = 7;
/** The highest the figure gets above its feet (arms up), for the layout. */
const FIGURE_TOP = 36;

/**
 * The fireworks at the finish, relative to where they go off (the flag foot, or the top of the
 * last words on phones), in px at the tuned size (they scale with the runner): each burst's
 * centre, radius, delay after the runner passes the flag or reaches the last words (s) and two
 * of the GOALS colours (the section's custom properties, with fallbacks).
 */
const BURSTS = [
  { dx: -34, dy: -78, radius: 30, delay: 0, colours: ['var(--goal-mint, #5df9c0)', 'var(--goal-sky, #6cc6ff)'] },
  { dx: 18, dy: -104, radius: 25, delay: 0.28, colours: ['var(--goal-coral, #ff8e7e)', 'var(--goal-violet, #b69cff)'] },
  { dx: 46, dy: -62, radius: 21, delay: 0.55, colours: ['var(--goal-sun, #ffd25e)', 'var(--goal-mint, #5df9c0)'] },
] as const;
const BURST_TIME = 1.25;
const RAYS = 10;

// Phones: the big lines (see buildStairsGeometry). Sizes in em of the word size.
/**
 * Stepped: how much further right each line ends than the one above (the step he lands and
 * runs on). Run-on: how much longer than the one above each line must be for that arrangement.
 */
const STAIRS_TREAD = 1.8;
/** How much lower each line is than the one above. */
const STAIRS_RISE = 1.75;
/** Where he lands on the next line, past the end of the line above (share of the tread). */
const STAIRS_LAND = 0.42;
/** Clear of the right edge (px): half the runner, who ends standing on the last character. */
const STAIRS_EDGE = 9;
/** How far a hop down a step arcs up first (px at the tuned size). */
const STAIRS_HOP = 11;
/** When he arrives at the full stop (s): shorter than the row, the way is shorter. */
const STAIRS_ARRIVE_AT = 4.6;
/** A line's words light up this far apart (s), the last one as he lands on the line. */
const STAIRS_STAGGER = 0.13;
/**
 * The staircase's fireworks, each right of a line's end: which line, how far along the free
 * room from that end to the right edge (0-1), its height from that line's baseline (in rises,
 * up is negative) and its radius (px at the tuned size). Delays and colours as BURSTS.
 */
const STAIRS_BURSTS = [
  { row: 0, along: 0.52, dy: -0.2, radius: 40 },
  { row: 1, along: 0.64, dy: 0.2, radius: 31 },
  { row: 0, along: 0.88, dy: -1.0, radius: 25 },
] as const;

interface Step {
  move: TrackMove;
  text: string | null;
  row: number;
  x0: number;
  x1: number;
  /** The line, or the words' baseline. */
  y: number;
  /** What the runner stands on: the line, or the words' x-height. */
  top: number;
  /** The visual top of the words (or the line), for clearances and the layout. */
  head: number;
  /** The underside of the words (or the line), what the runner hangs from. */
  under: number;
  /** Which merged stretch (see `buildGeometry`) the step belongs to. */
  group: number;
}

type Ease = 'linear' | 'in' | 'out' | 'smooth';

/** A stretch of the run. `y` is always where the feet are. */
interface Phase {
  mode: 'run' | 'hang' | 'air';
  /** The row its start is in, and its end (a leap down to the next row spans two). */
  row: number;
  row1?: number;
  /** Faces left (leaping back to the start of the next row). */
  back?: boolean;
  /** The stretch run along, hung from or jumped over, if any. */
  group: number | null;
  t0: number;
  t1: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** How far an air phase arcs up above the straight path. */
  lift: number;
  ease: Ease;
  up: boolean;
  toHang: boolean;
}

interface Run {
  phases: Phase[];
  /** When the runner reaches the finish (s). */
  arrive: number;
  finish: { x: number; y: number; hang: boolean; row: number };
  flag: { x: number; y: number; row: number } | null;
  /** Where the fireworks go off (the flag foot, or the top of the last words) and when (s). */
  fire: { x: number; y: number; row: number; at: number } | null;
}

interface Word {
  text: string;
  x: number;
  y: number;
  /** When it lights up (s). */
  litAt: number;
}

interface Burst {
  x: number;
  y: number;
  radius: number;
  /** When it goes off (s). */
  at: number;
  colours: readonly [string, string];
}

interface Geometry {
  width: number;
  height: number;
  /** Room at the top for the fireworks only (px). */
  headroom: number;
  /** The runner's size, and the same relative to the tuned size. */
  figure: number;
  unit: number;
  fontSize: number;
  lines: { x0: number; x1: number; y: number }[];
  words: Word[];
  bursts: Burst[];
  phases: Phase[];
  arrive: number;
  total: number;
  finish: { x: number; y: number; hang: boolean };
  flag: { x: number; y: number } | null;
}

interface TextBox {
  width: number;
  ascent: number;
  descent: number;
}

let measureContext: CanvasRenderingContext2D | null | undefined;

function measureText(text: string, size: number): TextBox {
  if (measureContext === undefined) {
    measureContext = document.createElement('canvas').getContext('2d');
  }
  if (!measureContext) return { width: text.length * size * 0.62, ascent: size * 0.74, descent: size * 0.22 };
  measureContext.font = `${WORD_WEIGHT} ${size}px ${WORD_FONT}`;
  const metrics = measureContext.measureText(text);
  return {
    width: metrics.width,
    ascent: metrics.actualBoundingBoxAscent || size * 0.74,
    descent: metrics.actualBoundingBoxDescent || 0,
  };
}

/** Width of steps `from`..`to` (exclusive), with the gaps after each but the last. */
function rowWidth(lengths: readonly number[], gaps: readonly number[], from: number, to: number): number {
  let width = 0;
  for (let index = from; index < to; index += 1) width += lengths[index]! + (index < to - 1 ? gaps[index]! : 0);
  return width;
}

interface Split {
  ranges: [from: number, to: number][];
  widest: number;
}

/**
 * The split of the steps into `rows` consecutive rows whose widest row is narrowest. Only ever
 * called with one row now; the search for more is kept, unused.
 */
function splitRows(lengths: readonly number[], gaps: readonly number[], rows: number): Split {
  const count = lengths.length;
  let best: Split | null = null;
  const walk = (from: number, left: number, ranges: Split['ranges'], widest: number) => {
    if (left === 1) {
      const last = Math.max(widest, rowWidth(lengths, gaps, from, count));
      if (!best || last < best.widest) best = { ranges: [...ranges, [from, count]], widest: last };
      return;
    }
    for (let to = from + 1; to <= count - (left - 1); to += 1) {
      walk(to, left - 1, [...ranges, [from, to]], Math.max(widest, rowWidth(lengths, gaps, from, to)));
    }
  };
  walk(0, Math.min(rows, count), [], 0);
  return best ?? { ranges: [[0, count]], widest: rowWidth(lengths, gaps, 0, count) };
}

function eased(ease: Ease, progress: number): number {
  switch (ease) {
    case 'in':
      return progress * progress;
    case 'out':
      return 1 - (1 - progress) * (1 - progress);
    case 'smooth':
      return progress * progress * (3 - 2 * progress);
    default:
      return progress;
  }
}

function feetAt(phase: Pick<Phase, 'y0' | 'y1' | 'lift' | 'ease'>, progress: number): number {
  const e = eased(phase.ease, progress);
  return phase.y0 + (phase.y1 - phase.y0) * e - phase.lift * 4 * e * (1 - e);
}

/** Where the runner is between moves: feet position, and whether he is hanging. */
interface Spot {
  x: number;
  feet: number;
  hang: boolean;
}

/** Where the track's last character is, for a finish on words (px). */
interface WordFinish {
  /** Its start and its middle, back from the end of the group. */
  start: number;
  middle: number;
  /** Its top, above the baseline. */
  top: number;
}

/** The run across the merged stretches `groups` (see buildGeometry) at `speed` (px/s). */
function buildRun(
  groups: readonly Step[],
  width: number,
  figure: number,
  speed: number,
  wordFinish: WordFinish,
): Run | null {
  // px constants follow the runner's size.
  const u = figure / TUNED_FIGURE;
  const feetOn = (group: Step) => (group.move === 'hang' ? group.under + HANG_DROP * figure : group.top);
  const airTime = (dx: number) => Math.max(0.36, (Math.abs(dx) / speed) * 1.1 + 0.1);
  const phases: Phase[] = [];
  let t = 0;
  const push = (phase: Omit<Phase, 't0' | 't1'>, duration: number) => {
    phases.push({ ...phase, t0: t, t1: t + duration });
    t += duration;
  };

  /** Clear the words in one arc, to a point just past them; returns that point. */
  const hop = (from: Spot, row: number, words: Step): Spot => {
    const to = { x: words.x1 + 6 * u, feet: words.head - JUMP_CLEARANCE * u, hang: false };
    const rise = from.feet - to.feet;
    const up = rise > 0;
    const arc = {
      y0: from.feet,
      y1: to.feet,
      ease: (from.hang ? 'in' : 'linear') as Ease,
      lift: up ? Math.min(rise + 30 * u, rise * 0.5 + 20 * u) : 16 * u,
    };
    // Raise the arc until the feet stay clear of the words all the way over.
    const clear = () => {
      for (let sample = 0; sample <= 40; sample += 1) {
        const progress = sample / 40;
        const x = from.x + (to.x - from.x) * progress;
        if (x >= words.x0 - 4 * u && x <= words.x1 + 4 * u && feetAt(arc, progress) > words.head - JUMP_CLEARANCE * u + 1) {
          return false;
        }
      }
      return true;
    };
    while (!clear() && arc.lift < 400 * u) arc.lift += 4 * u;
    push({ ...arc, row, group: words.group, mode: 'air', x0: from.x, x1: to.x, up, toHang: false }, airTime(to.x - from.x));
    return to;
  };

  /** From a spot to the next stretch, by the usual rules; returns where he lands. */
  const move = (from: Spot, row: number, next: Step) => {
    const nextHang = next.move === 'hang';
    const nextFeet = feetOn(next);
    const rise = from.feet - nextFeet;
    const up = rise > 0;
    let land: number;
    let lift: number;
    if (nextHang) {
      // Grab the words from below; coming from above, catch their very end.
      land = next.x0 + (up ? HANG_IN : HANG_IN_FROM_ABOVE) * u;
      lift = up ? Math.min(10 * u, rise / 3 + 4 * u) : from.hang ? 0 : 6 * u;
    } else {
      land = next.x0 + TOP_IN * u;
      // Up: an arc that clears the edge without towering over the track.
      lift = up ? Math.min(rise + 30 * u, rise * 0.5 + 20 * u) : from.hang ? 0 : 16 * u;
    }
    // Leaving a hang swings forward first; arriving into one from above drops, then glides in.
    const ease: Ease = from.hang ? (nextHang && !up ? 'smooth' : 'in') : nextHang && !up ? 'out' : 'linear';
    push(
      { row, group: null, mode: 'air', x0: from.x, x1: land, y0: from.feet, y1: nextFeet, lift, ease, up, toHang: nextHang },
      airTime(land - from.x),
    );
    return land;
  };

  const stops = groups.map((_, index) => index).filter((index) => groups[index]!.move !== 'jumpOver');
  if (stops.length === 0) return null;
  const first = groups[stops[0]!]!;
  let x = first.x0 + (first.move === 'hang' ? HANG_IN : TOP_IN) * u;
  let finish = { x, y: feetOn(first), hang: first.move === 'hang', row: first.row };
  let flag: Run['flag'] = null;
  let fire: Run['fire'] = null;

  stops.forEach((index, order) => {
    const group = groups[index]!;
    const hang = group.move === 'hang';
    const feet = feetOn(group);
    const nextIndex = stops[order + 1];
    const pace = hang ? speed * HANG_PACE : speed;
    let end = group.x1 - (hang ? HANG_OUT : TOP_OUT) * u;
    // Finishing on top of words whose last character is lower than the x-height he runs along
    // (a full stop): he runs to that character, then hops down onto it.
    const landFeet = group.y - wordFinish.top;
    const hopDown = nextIndex === undefined && group.move === 'runOnWords' && landFeet - feet > u;
    if (nextIndex === undefined && group.move === 'run') {
      // The finish: past the flag, which stands near the start of the last line.
      const length = group.x1 - group.x0;
      const flagX = group.x0 + length * 0.4;
      end = group.x1 - length * 0.15;
      flag = { x: flagX, y: group.y, row: group.row };
      fire = { x: flagX, y: group.y, row: group.row, at: t + Math.max(0, flagX - x) / pace };
    } else if (nextIndex === undefined) {
      // Finishing on words: on (or under) their last character.
      end = group.x1 - (hopDown ? wordFinish.start : wordFinish.middle);
    }
    end = Math.max(x, end);
    push(
      {
        row: group.row,
        group: index,
        mode: hang ? 'hang' : 'run',
        x0: x,
        x1: end,
        y0: feet,
        y1: feet,
        lift: 0,
        ease: 'linear',
        up: false,
        toHang: hang,
      },
      (end - x) / pace,
    );
    if (nextIndex === undefined) {
      let stop = { x: end, feet };
      if (hopDown) {
        const land = Math.max(end, group.x1 - wordFinish.middle);
        push(
          {
            row: group.row,
            group: null,
            mode: 'air',
            x0: end,
            x1: land,
            y0: feet,
            y1: landFeet,
            lift: 5 * u,
            ease: 'linear',
            up: false,
            toHang: false,
          },
          airTime(land - end),
        );
        stop = { x: land, feet: landFeet };
      }
      finish = { x: stop.x, y: stop.feet, hang, row: group.row };
      fire ??= { x: stop.x, y: group.head, row: group.row, at: t };
      return;
    }

    const next = groups[nextIndex]!;
    const jumped = groups.slice(index + 1, nextIndex);
    let from: Spot = { x: end, feet, hang };
    for (const words of jumped.filter((candidate) => candidate.row === group.row)) from = hop(from, group.row, words);

    if (next.row !== group.row && jumped.length === 0) {
      // Next row: one long leap down and back to its start, facing left, falling late so he
      // passes under this row's words before dropping onto the next.
      const nextHang = next.move === 'hang';
      const land = next.x0 + (nextHang ? HANG_IN : TOP_IN) * u;
      push(
        {
          row: group.row,
          row1: next.row,
          back: true,
          group: null,
          mode: 'air',
          x0: from.x,
          x1: land,
          y0: from.feet,
          y1: feetOn(next),
          lift: 16 * u,
          ease: 'in',
          up: false,
          toHang: nextHang,
        },
        airTime(land - from.x),
      );
      x = land;
      return;
    }

    if (next.row !== group.row) {
      // With words to clear on the way: off the right edge, back in from the left, one row down.
      const out = width + OFFSTAGE * u;
      push(
        {
          row: group.row,
          group: null,
          mode: 'air',
          x0: from.x,
          x1: out,
          y0: from.feet,
          y1: from.feet + 50 * u,
          lift: from.hang ? 0 : 14 * u,
          ease: from.hang ? 'in' : 'linear',
          up: false,
          toHang: false,
        },
        airTime(out - from.x),
      );
      const ahead = jumped.filter((candidate) => candidate.row === next.row);
      if (ahead.length > 0) {
        from = { x: -OFFSTAGE * u, feet: ahead[0]!.head - 60 * u, hang: false };
        for (const words of ahead) from = hop(from, next.row, words);
        x = move(from, next.row, next);
        return;
      }
      const nextHang = next.move === 'hang';
      const nextFeet = feetOn(next);
      const land = next.x0 + (nextHang ? HANG_IN : TOP_IN) * u;
      push(
        {
          row: next.row,
          group: null,
          mode: 'air',
          x0: -OFFSTAGE * u,
          x1: land,
          // Swings up into a hang, or drops onto a step.
          y0: nextHang ? nextFeet + 14 * u : nextFeet - 60 * u,
          y1: nextFeet,
          lift: 0,
          ease: nextHang ? 'out' : 'linear',
          up: nextHang,
          toHang: nextHang,
        },
        airTime(land + OFFSTAGE * u),
      );
      x = land;
      return;
    }

    x = move(from, group.row, next);
  });

  return { phases, arrive: t, finish, flag, fire };
}

/** Whether steps `index` and `index + 1` read on as one stretch (same height and move). */
function readsOn(track: readonly TrackStep[], index: number): boolean {
  const step = track[index]!;
  const next = track[index + 1];
  return Boolean(
    next && step.text && next.text && step.move === next.move && step.level === next.level && step.move !== 'jumpOver',
  );
}

function buildGeometry(width: number, compact: boolean, fullTrack: readonly TrackStep[]): Geometry | null {
  // Phones leave out the blank lines at either end (if any words remain).
  const track = compact ? withoutBlankEnds(fullTrack) : fullTrack;
  if (track.length === 0 || width <= 0) return null;

  // Measured at the base size, in em: lengths, the gaps after each step, and which gaps and
  // lengths may stretch (blank lines and the gaps between groups; never a word space).
  const boxes = track.map((step) => (step.text ? measureText(step.text, BASE_FONT) : null));
  const em = (px: number) => px / BASE_FONT;
  const spaceEm = em(measureText(' ', BASE_FONT).width);
  const lengths = track.map((_, index) => {
    const box = boxes[index];
    return box ? em(box.width) + 2 * PAD : index === track.length - 1 && index > 0 ? FINISH_BLANK : BLANK;
  });
  // Groups that read on are exactly a word space apart (their pads overlap).
  const gaps = track.map((_, index) => (readsOn(track, index) ? spaceEm - 2 * PAD : GAP));

  // One row, the words as big as it allows.
  const split = splitRows(lengths, gaps, 1);
  const fontSize = Math.min(MAX_FONT, width / split.widest);
  const scale = fontSize / BASE_FONT;
  const capHeight = measureText('H', BASE_FONT).ascent * scale;
  const figure = Math.min(
    RUNNER_SCALE * Math.sqrt(scale),
    compact ? (COMPACT_HANG_CAPS * capHeight) / HANG_DROP : Infinity,
  );
  const u = figure / TUNED_FIGURE;
  const xHeight = measureText('x', BASE_FONT).ascent * scale;

  // The two heights, per row: where the runner hangs, the low words (and lines) clear the feet
  // of a runner hanging under the high ones; otherwise the low level is just below the high.
  const lowFor = (from: number, to: number) => {
    let hangDepth = -1;
    let lowRise = 0;
    for (let index = from; index < to; index += 1) {
      const step = track[index]!;
      const box = boxes[index];
      if (step.move === 'hang' && step.level === 'high') hangDepth = Math.max(hangDepth, box!.descent * scale);
      if (step.level === 'low' && box) lowRise = Math.max(lowRise, box.ascent * scale);
    }
    const clear = hangDepth < 0 ? 0 : hangDepth + HANG_DROP * figure + LOW_CLEARANCE * u + lowRise;
    return Math.max(MIN_DROP * fontSize, clear);
  };

  // Each row fills the width, edge to edge: the spare room goes to its blank lines and the
  // gaps between groups, in proportion (row-local y for now: high at 0).
  const lineInset = (LINE_WIDTH * u) / 2;
  const steps: Step[] = [];
  split.ranges.forEach(([from, to], row) => {
    const low = lowFor(from, to);
    let stretchable = 0;
    for (let index = from; index < to; index += 1) {
      if (!track[index]!.text) stretchable += lengths[index]!;
      if (index < to - 1 && !readsOn(track, index)) stretchable += gaps[index]!;
    }
    const spare = Math.max(0, width - rowWidth(lengths, gaps, from, to) * fontSize);
    const stretch = stretchable > 0 ? 1 + spare / (stretchable * fontSize) : 1;
    let x = stretchable > 0 ? 0 : spare / 2;
    for (let index = from; index < to; index += 1) {
      const step = track[index]!;
      const box = boxes[index];
      const length = lengths[index]! * fontSize * (box ? 1 : stretch);
      const y = step.level === 'low' ? low : 0;
      steps.push({
        move: step.move,
        text: step.text ?? null,
        row,
        // Lines keep their round caps inside the drawing.
        x0: box ? x : Math.max(x, lineInset),
        x1: box ? x + length : Math.min(x + length, width - lineInset),
        y,
        // Lines: the runner stands on and hangs from their edges. On words he runs along the
        // x-height, his feet sinking a little into the letters.
        top: box ? y - xHeight + 2 * u : y - lineInset,
        head: box ? y - box.ascent * scale : y - lineInset,
        under: box ? y + box.descent * scale + u : y + lineInset,
        group: 0,
      });
      const gap = index < to - 1 ? gaps[index]! * fontSize * (readsOn(track, index) ? 1 : stretch) : 0;
      x += length + gap;
    }
  });

  // Steps that read on (same row, height and move) are one stretch for the runner.
  const groups: Step[] = [];
  steps.forEach((step, index) => {
    const previous = groups[groups.length - 1];
    if (previous && index > 0 && readsOn(track, index - 1) && steps[index - 1]!.row === step.row) {
      groups[groups.length - 1] = {
        ...previous,
        x1: step.x1,
        head: Math.min(previous.head, step.head),
        under: Math.max(previous.under, step.under),
      };
    } else {
      groups.push({ ...step, group: groups.length });
    }
    step.group = groups.length - 1;
  });

  // Pace: the runner arrives at about the same time on every width.
  let speed = 150;
  // The last character (the full stop): where it starts, its middle and its top.
  const lastText = track[track.length - 1]?.text?.trimEnd() ?? '';
  const lastBox = measureText(lastText.slice(-1) || ' ', BASE_FONT);
  const wordFinish: WordFinish = {
    start: (PAD * BASE_FONT + lastBox.width) * scale,
    middle: (PAD * BASE_FONT + lastBox.width / 2) * scale,
    top: lastBox.ascent * scale,
  };
  let run = buildRun(groups, width, figure, speed, wordFinish);
  if (!run) return null;
  for (let pass = 0; pass < 2; pass += 1) {
    speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed * (run.arrive / ARRIVE_AT)));
    run = buildRun(groups, width, figure, speed, wordFinish)!;
  }
  const { flag, fire } = run;

  // Fireworks near the flag, kept inside the drawing.
  const sizeRatio = u;
  const bursts: (Burst & { row: number })[] = [];
  if (fire) {
    for (const burst of BURSTS) {
      const radius = burst.radius * sizeRatio;
      const reach = radius * 1.3 + 3;
      bursts.push({
        x: Math.min(width - reach, Math.max(reach, fire.x + burst.dx * sizeRatio)),
        y: fire.y + burst.dy * sizeRatio,
        radius,
        at: fire.at + burst.delay,
        colours: burst.colours,
        row: fire.row,
      });
    }
  }

  // Stack the rows by what they actually take up: words, lines, the runner's whole path and
  // the fireworks.
  const rows = split.ranges.length;
  const top: number[] = Array.from({ length: rows }, () => Infinity);
  const bottom: number[] = Array.from({ length: rows }, () => -Infinity);
  const extend = (row: number, y0: number, y1: number) => {
    top[row] = Math.min(top[row]!, y0);
    bottom[row] = Math.max(bottom[row]!, y1);
  };
  steps.forEach((step) => extend(step.row, step.head - 1, step.under + 1));
  run.phases.forEach((phase) => {
    // A leap to the next row is between the rows; it does not set either one's extent.
    if (phase.row1 !== undefined && phase.row1 !== phase.row) return;
    for (let sample = 0; sample <= 24; sample += 1) {
      const progress = sample / 24;
      const x = phase.x0 + (phase.x1 - phase.x0) * progress;
      if (x < -10 || x > width + 10) continue;
      const feet = feetAt(phase, progress);
      extend(phase.row, feet - FIGURE_TOP * figure, feet + 3 * u);
    }
  });
  // Only the drawing's top makes room for the fireworks (with one row, that is all of them).
  // That headroom is pulled up into the space above the track, so the spacing is judged from
  // the words and lines.
  const contentTop = top[0]!;
  bursts.forEach((burst) => {
    if (burst.row === 0) extend(0, burst.y - burst.radius * 1.3 - 3 * u, burst.y + burst.radius * 1.3 + 8 * u);
  });
  const offsets: number[] = [];
  top.forEach((rowTop, row) => {
    offsets[row] = row === 0 ? MARGIN * u - rowTop : offsets[row - 1]! + bottom[row - 1]! + ROW_GAP * u - rowTop;
  });
  const height = Math.ceil(offsets[rows - 1]! + bottom[rows - 1]! + MARGIN * u);
  const headroom = Math.max(0, contentTop - top[0]!);

  // Words, one by one, each lit when the runner reaches it (under it, on it, or over it).
  const phases = run.phases.map((phase) => ({
    ...phase,
    y0: phase.y0 + offsets[phase.row]!,
    y1: phase.y1 + offsets[phase.row1 ?? phase.row]!,
  }));
  const words: Word[] = [];
  steps.forEach((step) => {
    if (!step.text) return;
    const start = step.x0 + PAD * fontSize;
    let cursor = 0;
    for (const text of step.text.split(/\s+/).filter(Boolean)) {
      const at = step.text.indexOf(text, cursor);
      cursor = at + text.length;
      const x = start + measureText(step.text.slice(0, at), BASE_FONT).width * scale;
      const wordWidth = measureText(text, BASE_FONT).width * scale;
      const trigger = step.move === 'jumpOver' ? x + wordWidth / 2 : x + Math.min(6 * u, wordWidth * 0.3);
      const phase = phases.find((candidate) => candidate.group === step.group && candidate.x1 >= trigger);
      const span = phase ? phase.x1 - phase.x0 : 0;
      let litAt = run.arrive;
      if (phase) {
        const progress = span > 0 ? Math.min(1, Math.max(0, (trigger - phase.x0) / span)) : 0;
        litAt = phase.t0 + progress * (phase.t1 - phase.t0);
      }
      words.push({ text, x, y: step.y + offsets[step.row]!, litAt });
    }
  });

  const lastBurst = bursts[bursts.length - 1];
  return {
    width,
    height,
    headroom,
    figure,
    unit: u,
    fontSize,
    lines: steps
      .filter((step) => !step.text)
      .map((step) => ({ x0: step.x0, x1: step.x1, y: step.y + offsets[step.row]! })),
    words,
    bursts: bursts.map(({ row, ...burst }) => ({ ...burst, y: burst.y + offsets[row]! })),
    phases,
    arrive: run.arrive,
    total: Math.max(run.arrive + (run.finish.hang ? 0.3 : CHEER_TIME), lastBurst ? lastBurst.at + BURST_TIME : 0),
    finish: { x: run.finish.x, y: run.finish.y + offsets[run.finish.row]!, hang: run.finish.hang },
    flag: flag && { x: flag.x, y: flag.y + offsets[flag.row]! },
  };
}

/**
 * Phones: the sentence in a few big lines (`benefitsPhoneLines`) that the runner comes down,
 * instead of one row that is too small to read there (owner, 2026-12-28). Two arrangements,
 * chosen from the lines' lengths:
 * - run-on (each line at least a tread longer than the one above): the lines start flush left.
 *   He runs along a line, drops off its end onto the next one and runs on along it, so the way
 *   stays left to right;
 * - stepped (otherwise): each line ends a tread further right than the one above, so the lines'
 *   ends are stairs: a hop onto each next line and a few strides along its overhang.
 * Either way he ends on the last character (the full stop), with the fireworks above. Words he
 * runs past light up as he reaches them; words left of where he lands on a line light up in
 * turn as he lands. Same figure, words and fireworks as the row; the result is a `Geometry`
 * like the row's.
 */
function buildStairsGeometry(width: number, lines: readonly string[]): Geometry | null {
  const texts = lines.map((line) => line.trim()).filter(Boolean);
  if (texts.length < 2 || width <= 0) return null;
  const last = texts.length - 1;
  const boxes = texts.map((text) => measureText(text, BASE_FONT));
  const ems = boxes.map((box) => box.width / BASE_FONT);
  const runOn = ems.every((length, row) => row === 0 || length >= ems[row - 1]! + STAIRS_TREAD);

  // The words as big as the arrangement allows. Room at the right edge for the runner standing
  // on the last character.
  const right = width - STAIRS_EDGE;
  let fontSize = MAX_FONT;
  ems.forEach((length, row) => {
    fontSize = Math.min(fontSize, right / (length + (runOn ? 0 : (last - row) * STAIRS_TREAD)));
  });
  const scale = fontSize / BASE_FONT;
  const figure = RUNNER_SCALE * Math.sqrt(scale);
  const u = figure / TUNED_FIGURE;
  const xHeight = measureText('x', BASE_FONT).ascent * scale;
  const tread = STAIRS_TREAD * fontSize;
  const rise = STAIRS_RISE * fontSize;

  const rows = boxes.map((box, row) => {
    const x1 = runOn ? box.width * scale : right - (last - row) * tread;
    const y = row * rise;
    return {
      text: texts[row]!,
      x0: x1 - box.width * scale,
      x1,
      y,
      top: y - xHeight + 2 * u,
      head: y - box.ascent * scale,
      under: y + box.descent * scale + u,
    };
  });

  // The last character (the full stop): he runs to it and hops down onto it.
  const lastBox = measureText(texts[last]!.slice(-1), BASE_FONT);
  const stop = { start: lastBox.width * scale, middle: (lastBox.width / 2) * scale, top: lastBox.ascent * scale };

  const build = (speed: number) => {
    const phases: Phase[] = [];
    /** Where and when he lands on each line (px, s). */
    const landed: { x: number; at: number }[] = [{ x: rows[0]!.x0, at: 0 }];
    let t = 0;
    const push = (phase: Omit<Phase, 't0' | 't1' | 'row' | 'up' | 'toHang'>, duration: number) => {
      phases.push({ ...phase, row: 0, up: false, toHang: false, t0: t, t1: t + duration });
      t += duration;
    };
    const airTime = (dx: number) => Math.max(0.36, (Math.abs(dx) / speed) * 1.1 + 0.1);
    let x = rows[0]!.x0 + TOP_IN * u;
    let finish = { x, y: rows[0]!.top };
    rows.forEach((row, index) => {
      const final = index === last;
      const landFeet = row.y - stop.top;
      const hopDown = final && landFeet - row.top > u;
      const end = Math.max(x, final ? row.x1 - (hopDown ? stop.start : stop.middle) : row.x1 - TOP_OUT * u);
      push({ mode: 'run', group: index, x0: x, x1: end, y0: row.top, y1: row.top, lift: 0, ease: 'linear' }, (end - x) / speed);
      if (!final) {
        // Down a line: off the end of this one, onto the next one just past it.
        const next = rows[index + 1]!;
        const land = row.x1 + STAIRS_LAND * tread;
        push(
          { mode: 'air', group: null, x0: end, x1: land, y0: row.top, y1: next.top, lift: STAIRS_HOP * u, ease: 'in' },
          airTime(land - end),
        );
        landed[index + 1] = { x: land, at: t };
        x = land;
        return;
      }
      finish = { x: end, y: row.top };
      if (hopDown) {
        const land = Math.max(end, row.x1 - stop.middle);
        push(
          { mode: 'air', group: null, x0: end, x1: land, y0: row.top, y1: landFeet, lift: 5 * u, ease: 'linear' },
          airTime(land - end),
        );
        finish = { x: land, y: landFeet };
      }
    });
    return { phases, landed, arrive: t, finish };
  };
  // Pace: he arrives at about the same time on every width.
  let speed = 120;
  let run = build(speed);
  for (let pass = 0; pass < 2; pass += 1) {
    speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed * (run.arrive / STAIRS_ARRIVE_AT)));
    run = build(speed);
  }

  // Fireworks. Stepped: in the empty corner above the stairs, right of the upper lines' ends.
  // Run-on: over the finish, as on the row (the lines above are shorter, so it is clear there).
  const bursts: Burst[] = runOn
    ? BURSTS.map((burst) => {
        const radius = burst.radius * u;
        const reach = radius * 1.3 + 3;
        return {
          x: Math.min(width - reach, Math.max(reach, run.finish.x + burst.dx * u)),
          y: rows[last]!.head + burst.dy * u,
          radius,
          at: run.arrive + burst.delay,
          colours: burst.colours,
        };
      })
    : STAIRS_BURSTS.map((burst, index) => {
        const row = rows[Math.min(burst.row, last - 1)]!;
        const radius = Math.min(burst.radius * u, (right - row.x1) * 0.42);
        const reach = radius * 1.3 + 3;
        const centre = row.x1 + (right - row.x1) * burst.along;
        return {
          x: Math.min(right - reach, Math.max(row.x1 + reach, centre)),
          y: row.y + burst.dy * rise,
          radius,
          at: run.arrive + BURSTS[index % BURSTS.length]!.delay,
          colours: BURSTS[index % BURSTS.length]!.colours,
        };
      });

  // What the drawing takes up: the words, the runner on the first line, the fireworks.
  const contentTop = Math.min(rows[0]!.head - 1, rows[0]!.top - FIGURE_TOP * figure);
  const top = Math.min(contentTop, ...bursts.map((burst) => burst.y - burst.radius * 1.3 - 3 * u));
  const bottom = rows[last]!.under + 3 * u;
  const offset = MARGIN * u - top;

  const words: Word[] = [];
  rows.forEach((row, index) => {
    const phase = run.phases.find((candidate) => candidate.group === index)!;
    const landing = run.landed[index]!;
    const parts = row.text.split(/\s+/).filter(Boolean);
    let cursor = 0;
    const placed = parts.map((text) => {
      const at = row.text.indexOf(text, cursor);
      cursor = at + text.length;
      const x = row.x0 + measureText(row.text.slice(0, at), BASE_FONT).width * scale;
      return { text, x, trigger: x + Math.min(6 * u, measureText(text, BASE_FONT).width * scale * 0.3) };
    });
    // Words left of where he lands on the line: in turn, the last of them as he lands.
    const behind = index === 0 ? 0 : placed.filter((word) => word.trigger <= landing.x).length;
    placed.forEach((word, order) => {
      let litAt: number;
      if (order < behind) {
        litAt = Math.max(0, landing.at - (behind - 1 - order) * STAIRS_STAGGER);
      } else {
        // The others: each as he reaches it.
        const span = phase.x1 - phase.x0;
        const progress = span > 0 ? Math.min(1, Math.max(0, (word.trigger - phase.x0) / span)) : 0;
        litAt = phase.t0 + progress * (phase.t1 - phase.t0);
      }
      words.push({ text: word.text, x: word.x, y: row.y + offset, litAt });
    });
  });

  const lastBurst = bursts.reduce<Burst | undefined>((latest, burst) => (!latest || burst.at > latest.at ? burst : latest), undefined);
  return {
    width,
    height: Math.ceil(offset + bottom + MARGIN * u),
    headroom: Math.max(0, contentTop - top),
    figure,
    unit: u,
    fontSize,
    lines: [],
    words,
    bursts: bursts.map((burst) => ({ ...burst, y: burst.y + offset })),
    phases: run.phases.map((phase) => ({ ...phase, y0: phase.y0 + offset, y1: phase.y1 + offset })),
    arrive: run.arrive,
    total: Math.max(run.arrive + CHEER_TIME, lastBurst ? lastBurst.at + BURST_TIME : 0),
    finish: { x: run.finish.x, y: run.finish.y + offset, hang: false },
    flag: null,
  };
}

/** Limb angles in radians from straight down, positive = forward (to the right). */
interface Pose {
  legs: [thigh: number, shin: number][];
  arms: [upper: number, fore: number][];
  bob: number;
  lean: number;
  /** Hands placed directly (hanging), instead of `arms`. */
  hands?: [x: number, y: number][];
  head?: [x: number, y: number];
}

const STAND: Pose = { legs: [[0.1, 0.1], [-0.1, -0.1]], arms: [[0.15, 0.2], [-0.15, -0.1]], bob: 0, lean: 0 };
const CHEER: Pose = { legs: [[0.16, 0.16], [-0.16, -0.16]], arms: [[2.6, 2.75], [-2.6, -2.75]], bob: -1, lean: 0 };

function runPose(cycle: number): Pose {
  const swing = Math.sin(cycle);
  const legs = [cycle, cycle + Math.PI].map((c): [number, number] => {
    const thigh = 0.62 * Math.sin(c);
    return [thigh, thigh - 0.2 - 0.9 * Math.max(0, -Math.cos(c))];
  });
  return {
    legs,
    arms: [
      [-0.7 * swing, -0.7 * swing + 1.2],
      [0.7 * swing, 0.7 * swing + 1.2],
    ],
    bob: -Math.abs(Math.cos(cycle)) * 1.6,
    lean: 2,
  };
}

function jumpPose(up: boolean, progress: number): Pose {
  // Tucked on the way up, legs reaching down for the landing at the end.
  const reach = Math.max(0, (progress - 0.6) / 0.4);
  return {
    legs: [
      [(up ? 1.15 : 0.6) * (1 - reach) + 0.2 * reach, -0.7 * (1 - reach) + 0.1 * reach],
      [(up ? 0.55 : 0.1) * (1 - reach) - 0.15 * reach, -1.1 * (1 - reach) - 0.15 * reach],
    ],
    arms: [
      [up ? 2.4 : 2.0, up ? 2.8 : 2.3],
      [up ? 1.7 : -1.9, up ? 2.2 : -2.2],
    ],
    bob: 0,
    lean: 1.5,
  };
}

/** In the air towards a hang: both arms up for the line, legs trailing. */
function reachPose(progress: number): Pose {
  const tuck = 1 - progress;
  return {
    legs: [
      [0.2 + 0.6 * tuck, -0.2 - 0.3 * tuck],
      [-0.05 + 0.3 * tuck, -0.45 - 0.3 * tuck],
    ],
    arms: [
      [2.75, 2.95],
      [2.5, 2.75],
    ],
    bob: 0,
    lean: 1,
  };
}

/** Hand over hand: one hand holds while the body passes under it, the other swings ahead. */
function hangPose(cycle: number): Pose {
  const turn = cycle / Math.PI;
  const step = Math.floor(turn);
  const f = turn - step;
  const holding: [number, number] = [HANG_REACH * (1 - 2 * f), -HANG_DROP];
  const swinging: [number, number] = [-HANG_REACH * (1 - 2 * f), -HANG_DROP + 3.5 * Math.sin(Math.PI * f)];
  const sway = Math.sin(cycle);
  return {
    legs: [
      [0.3 + 0.25 * sway, 0.05 + 0.2 * sway],
      [-0.12 + 0.25 * sway, -0.45 + 0.2 * sway],
    ],
    arms: [],
    hands: step % 2 === 0 ? [holding, swinging] : [swinging, holding],
    head: [1, -25],
    bob: 0,
    lean: 0,
  };
}

/** Where the runner is and how it stands at time `t` (s). */
function frameAt(geometry: Geometry, t: number): { x: number; y: number; pose: Pose; back?: boolean } {
  if (t >= geometry.arrive) {
    const { x, y, hang } = geometry.finish;
    if (hang) return { x, y, pose: hangPose(0) };
    return { x, y, pose: t >= geometry.total ? STAND : CHEER };
  }
  const phase = geometry.phases.find((candidate) => t < candidate.t1) ?? geometry.phases[geometry.phases.length - 1]!;
  const span = phase.t1 - phase.t0 || 1;
  const progress = Math.min(1, Math.max(0, (t - phase.t0) / span));
  const x = phase.x0 + (phase.x1 - phase.x0) * progress;
  const cycle = x / geometry.unit;
  if (phase.mode === 'run') return { x, y: phase.y0, pose: runPose(cycle * STRIDE) };
  if (phase.mode === 'hang') return { x, y: phase.y0, pose: hangPose(cycle * HANG_STRIDE) };
  const pose = phase.toHang ? reachPose(progress) : jumpPose(phase.up, progress);
  return { x, y: feetAt(phase, progress), pose, back: phase.back };
}

const fixed = (value: number) => value.toFixed(2);

function limb(x: number, y: number, first: number, firstLength: number, second: number, secondLength: number): string {
  const kx = x + Math.sin(first) * firstLength;
  const ky = y + Math.cos(first) * firstLength;
  const ex = kx + Math.sin(second) * secondLength;
  const ey = ky + Math.cos(second) * secondLength;
  return `${fixed(x)},${fixed(y)} ${fixed(kx)},${fixed(ky)} ${fixed(ex)},${fixed(ey)}`;
}

/** An arm from the shoulder straight up to a hand on the line, the elbow bent slightly back. */
function reachingLimb(x: number, y: number, hx: number, hy: number): string {
  const dx = hx - x;
  const dy = hy - y;
  const length = Math.hypot(dx, dy) || 1;
  const ex = (x + hx) / 2 + (dy / length) * 1.2;
  const ey = (y + hy) / 2 - (dx / length) * 1.2;
  return `${fixed(x)},${fixed(y)} ${fixed(ex)},${fixed(ey)} ${fixed(hx)},${fixed(hy)}`;
}

/** The figure's SVG attributes at a moment. */
interface FigureShape {
  transform: string;
  head: { cx: string; cy: string };
  torso: { x1: string; y1: string; x2: string; y2: string };
  legs: string[];
  arms: string[];
}

function shapeAt(geometry: Geometry, t: number): FigureShape {
  const { x, y, pose, back } = frameAt(geometry, t);
  const hipY = HIP + pose.bob;
  const shoulderX = pose.lean;
  const shoulderY = SHOULDER + pose.bob;
  const [headX, headY] = pose.head ?? [pose.lean * 1.2, HEAD + pose.bob];
  return {
    transform: `translate(${fixed(x)} ${fixed(y)}) scale(${back ? -geometry.figure : geometry.figure} ${geometry.figure})`,
    head: { cx: fixed(headX), cy: fixed(headY) },
    torso: { x1: fixed(shoulderX), y1: fixed(shoulderY), x2: '0', y2: fixed(hipY) },
    legs: pose.legs.map(([thigh, shin]) => limb(0, hipY, thigh, THIGH, shin, SHIN)),
    arms: pose.hands
      ? pose.hands.map(([hx, hy]) => reachingLimb(shoulderX, shoulderY + 1, hx, hy))
      : pose.arms.map(([upper, fore]) => limb(shoulderX, shoulderY + 1, upper, UPPER_ARM, fore, FOREARM)),
  };
}

interface Refs {
  figure: SVGGElement | null;
  head: SVGCircleElement | null;
  torso: SVGLineElement | null;
  legs: (SVGPolylineElement | null)[];
  arms: (SVGPolylineElement | null)[];
  words: (SVGTextElement | null)[];
  bursts: (SVGGElement | null)[];
}

function drawFigure(refs: Refs, shape: FigureShape) {
  refs.figure?.setAttribute('transform', shape.transform);
  refs.head?.setAttribute('cx', shape.head.cx);
  refs.head?.setAttribute('cy', shape.head.cy);
  Object.entries(shape.torso).forEach(([name, value]) => refs.torso?.setAttribute(name, value));
  shape.legs.forEach((points, index) => refs.legs[index]?.setAttribute('points', points));
  shape.arms.forEach((points, index) => refs.arms[index]?.setAttribute('points', points));
}

/** A burst at `progress` (0–1): rays and dots fly out, then fade; the dots drop a little. */
function drawBurst(group: SVGGElement, burst: Burst, progress: number) {
  if (progress <= 0 || progress >= 1) {
    group.setAttribute('opacity', '0');
    return;
  }
  const spread = 1 - (1 - progress) ** 3;
  const fade = progress < 0.1 ? progress / 0.1 : 1 - ((progress - 0.1) / 0.9) ** 1.6;
  group.setAttribute('opacity', fade.toFixed(3));
  const parts = group.children;
  for (let index = 0; index < RAYS; index += 1) {
    const angle = (index / RAYS) * Math.PI * 2 + burst.radius;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const outer = burst.radius * spread;
    const ray = parts[index * 2];
    const dot = parts[index * 2 + 1];
    ray?.setAttribute('x1', fixed(burst.x + dx * outer * 0.5));
    ray?.setAttribute('y1', fixed(burst.y + dy * outer * 0.5));
    ray?.setAttribute('x2', fixed(burst.x + dx * outer));
    ray?.setAttribute('y2', fixed(burst.y + dy * outer));
    dot?.setAttribute('cx', fixed(burst.x + dx * outer * 1.2));
    dot?.setAttribute('cy', fixed(burst.y + dy * outer * 1.2 + 6 * progress * progress));
  }
}

/** Everything that moves, at time `t` (s). `lit` remembers which words are lit already. */
function paint(refs: Refs, geometry: Geometry, t: number, lit: boolean[]) {
  drawFigure(refs, shapeAt(geometry, t));
  geometry.words.forEach((word, index) => {
    // Nothing is lit before the run starts (it may wait a while, see `hold`).
    const on = t > 0 && t >= word.litAt;
    if (lit[index] === on) return;
    lit[index] = on;
    refs.words[index]?.classList.toggle(styles.on ?? 'on', on);
  });
  geometry.bursts.forEach((burst, index) => {
    const group = refs.bursts[index];
    if (group) drawBurst(group, burst, (t - burst.at) / BURST_TIME);
  });
}

/** The runner at the finish, drawn by React: printed instead of the live one. */
function PrintFigure({ shape }: { shape: FigureShape }) {
  return (
    <g className={styles.printOnly} transform={shape.transform} style={{ strokeWidth: LINE_WIDTH }}>
      <circle cx={shape.head.cx} cy={shape.head.cy} r={HEAD_RADIUS} />
      <line {...shape.torso} />
      {[...shape.legs, ...shape.arms].map((points, index) => (
        <polyline key={index} points={points} />
      ))}
    </g>
  );
}

/**
 * Counts completed font loads (the given font, and any later 'loadingdone'), so text measured
 * with a fallback font is measured again once the real one is there, however late it arrives.
 */
function useFontLoads(font: string): number {
  const [loads, setLoads] = useState(0);
  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    let active = true;
    const bump = () => {
      if (active) setLoads((count) => count + 1);
    };
    document.fonts.addEventListener('loadingdone', bump);
    document.fonts.load(font).then(bump, () => undefined);
    return () => {
      active = false;
      document.fonts.removeEventListener('loadingdone', bump);
    };
  }, [font]);
  return loads;
}

export interface RunnerTrackProps {
  className?: string;
  /** Never animate (reduced motion): all words lit, the runner standing at the finish. */
  still?: boolean;
  /** Not yet: the run waits (dark, the runner at the start) while this is true. */
  hold?: boolean;
}

/** Whether a drawn word lights up in the accent colour (see `benefitsAccentWords`). */
function isAccentWord(text: string): boolean {
  const bare = text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return benefitsAccentWords.includes(bare);
}

export function RunnerTrack({ className, still = false, hold = false }: RunnerTrackProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ width: 0, compact: false });
  // The words are measured in the display font: `fontLoads` changing triggers a re-measure.
  const fontLoads = useFontLoads(`${WORD_WEIGHT} 1em ${WORD_FONT}`);
  const geometry = useMemo(
    () => {
      if (layout.width <= 0) return null;
      // Phones: the big lines; the row if there are fewer than two of them.
      const stairs = layout.compact ? buildStairsGeometry(layout.width, benefitsPhoneLines) : null;
      return stairs ?? buildGeometry(layout.width, layout.compact, benefitsTrack);
    },
    [layout, fontLoads],
  );
  const finalShape = useMemo(() => geometry && shapeAt(geometry, geometry.total), [geometry]);
  const [entry, finish] = useEntryReplay(wrapRef, { disabled: still, startLine: 0.2, hold });
  const inView = useInView(wrapRef);
  const elapsed = useRef(0);
  const refs = useRef<Refs>({ figure: null, head: null, torso: null, legs: [], arms: [], words: [], bursts: [] });

  // Track width (the SVG is drawn 1:1 in px, so lines stay crisp and the runner undistorted),
  // and whether this is a phone (see COMPACT_BELOW).
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const update = () => {
      const width = Math.round(wrap.clientWidth);
      const compact = window.innerWidth < COMPACT_BELOW;
      setLayout((current) => (current.width === width && current.compact === compact ? current : { width, compact }));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  // The run: frames only while playing and on screen; elapsed time survives pauses.
  useLayoutEffect(() => {
    if (!geometry) return;
    const target = refs.current;
    // Which words are lit as last painted (fresh each time: the elements may be new).
    const lit: boolean[] = [];
    if (entry === 'waiting') {
      elapsed.current = 0;
      paint(target, geometry, 0, lit);
      return;
    }
    if (entry === 'done') {
      paint(target, geometry, geometry.total, lit);
      return;
    }
    paint(target, geometry, elapsed.current, lit);
    if (!inView) {
      // Left through the top while running: finished, so it never resumes mid-run.
      if ((wrapRef.current?.getBoundingClientRect().bottom ?? 1) <= 0) finish();
      return;
    }

    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // A long gap (hidden tab) does not skip the run ahead.
      elapsed.current += Math.min(now - last, 50) / 1000;
      last = now;
      if (elapsed.current >= geometry.total) {
        paint(target, geometry, geometry.total, lit);
        finish();
        return;
      }
      paint(target, geometry, elapsed.current, lit);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [geometry, entry, inView, finish]);

  return (
    <div ref={wrapRef} className={cx(styles.track, className)}>
      <p className="visually-hidden">{benefitsSentence}</p>
      {geometry && finalShape && (
        <svg
          className={cx(styles.svg, entry === 'playing' && styles.playing, entry === 'waiting' && styles.waiting)}
          width={geometry.width}
          height={geometry.height}
          viewBox={`0 0 ${geometry.width} ${geometry.height}`}
          style={{ marginTop: -Math.round(geometry.headroom) }}
          aria-hidden="true"
          focusable="false"
        >
          <g className={styles.words} style={{ fontSize: `${geometry.fontSize.toFixed(2)}px` }}>
            {geometry.words.map((word, index) => (
              <text
                key={index}
                ref={(element) => {
                  refs.current.words[index] = element;
                }}
                className={cx(styles.word, isAccentWord(word.text) && styles.accent)}
                x={fixed(word.x)}
                y={fixed(word.y)}
              >
                {word.text}
              </text>
            ))}
          </g>

          <g className={styles.fireworks} style={{ strokeWidth: 1.6 * geometry.unit }}>
            {geometry.bursts.map((burst, index) => (
              <g
                key={index}
                ref={(element) => {
                  refs.current.bursts[index] = element;
                }}
                opacity="0"
              >
                {Array.from({ length: RAYS }, (_, ray) => [
                  <line key={`ray-${ray}`} style={{ stroke: burst.colours[ray % 2] }} />,
                  <circle
                    key={`dot-${ray}`}
                    r={fixed(1.4 * geometry.unit)}
                    style={{ fill: burst.colours[(ray + 1) % 2] }}
                  />,
                ])}
              </g>
            ))}
          </g>

          <g className={styles.lines} style={{ strokeWidth: LINE_WIDTH * geometry.unit }}>
            {geometry.lines.map((line, index) => (
              <line key={index} x1={fixed(line.x0)} y1={fixed(line.y)} x2={fixed(line.x1)} y2={fixed(line.y)} />
            ))}

            {geometry.flag && (
              <g
                transform={`translate(${fixed(geometry.flag.x)} ${fixed(geometry.flag.y)}) scale(${geometry.figure})`}
                style={{ strokeWidth: LINE_WIDTH }}
              >
                <line x1="0" y1="0" x2="0" y2="-30" />
                <path className={styles.flag} d="M0 -30 L13 -25.5 L0 -21 Z" />
              </g>
            )}

          </g>

          {/* The runner has a group (and glow) of its own, so the lines are not repainted
              with every frame he moves. */}
          <g className={styles.runner}>
            <g
              className={styles.live}
              style={{ strokeWidth: LINE_WIDTH }}
              ref={(element) => {
                refs.current.figure = element;
              }}
            >
              <circle
                ref={(element) => {
                  refs.current.head = element;
                }}
                r={HEAD_RADIUS}
              />
              <line
                ref={(element) => {
                  refs.current.torso = element;
                }}
              />
              {[0, 1].map((index) => (
                <polyline
                  key={`leg-${index}`}
                  ref={(element) => {
                    refs.current.legs[index] = element;
                  }}
                />
              ))}
              {[0, 1].map((index) => (
                <polyline
                  key={`arm-${index}`}
                  ref={(element) => {
                    refs.current.arms[index] = element;
                  }}
                />
              ))}
            </g>

            <PrintFigure shape={finalShape} />
          </g>
        </svg>
      )}
    </div>
  );
}
