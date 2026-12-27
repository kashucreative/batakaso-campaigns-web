import { useEffect, useRef, type RefObject } from 'react';

/*
 * The client portal's "binary decode": the KPI numbers and the plays-per-day chart first show
 * as green 0s and 1s, which then resolve into the real numbers and the real line. (The product
 * bars' digits are plain CSS, in the module.) It runs in two modes, each on its own time base:
 * - `entrance`: in the first entrance of a page view, timed from the start of the entrance;
 * - `replay`: each time the visitor chooses a campaign with numbers, shorter, timed from the click.
 *
 * Keep each timeline in step with its CSS timeline at the top of ClientPortal.module.css (the
 * custom properties are named at each value).
 */

interface Timeline {
  /** The KPIs' digits start scrambling, a tile later than the one before (ms, ms). */
  kpiCodeAt: number;
  kpiStep: number;
  /** Each tile then resolves its characters left to right, a tile later than the one before. */
  kpiResolveAt: number;
  kpiResolveStep: number;
  kpiResolveMs: number;
  /** The chart's field of digits climbs in from here over `chartCodeInMs`, each column up to `chartJitterMs` late. */
  chartCodeAt: number;
  chartCodeInMs: number;
  chartJitterMs: number;
  /** The line draws; the digits dissolve just behind its head. */
  drawAt: number;
  drawMs: number;
  /** The loop ends here; nothing runs after it (`onEnd` is called then). */
  endMs: number;
}

/**
 * The dashboard's part of the entrance starts this late (ms; = --dash-at in the CSS module):
 * first the text comes in, then the dashboard.
 */
const DASH_AT = 1400;

/** The entrance's decode: ms from the start of the entrance. */
const ENTRANCE: Timeline = {
  kpiCodeAt: DASH_AT + 700, // --kpi-at: the KPI tiles come up
  kpiStep: 80, // --kpi-step
  kpiResolveAt: DASH_AT + 1050,
  kpiResolveStep: 140,
  kpiResolveMs: 420,
  // The real number takes over at --kpi-swap-at + i x --kpi-swap-step (--dash-at + 1550 ms, 140 ms), after the last character.
  chartCodeAt: DASH_AT + 850, // --box-at: the chart's box comes up
  chartCodeInMs: 450,
  chartJitterMs: 150,
  drawAt: DASH_AT + 1300, // --draw-at
  drawMs: 1000, // --draw-time
  endMs: DASH_AT + 1300 + 1000 + 150, // the last digits gone
};

/**
 * A replay's decode: ms from the click. The tiles and boxes are already there, so the digits
 * start at once. All the replay's CSS animations (the `--re-*` properties) end by `endMs`.
 */
const REPLAY: Timeline = {
  kpiCodeAt: 0,
  kpiStep: 0,
  kpiResolveAt: 250,
  kpiResolveStep: 90,
  kpiResolveMs: 330,
  // The real number takes over at --re-kpi-swap-at + i x --re-kpi-swap-step (640 ms, 90 ms).
  chartCodeAt: 0,
  chartCodeInMs: 250,
  chartJitterMs: 80,
  drawAt: 280, // --re-draw-at
  drawMs: 850, // --re-draw-time
  endMs: 1500, // after the last day's dot has popped (--re-dot-at + 400 ms)
};

const TIMELINES: Record<DecodeMode, Timeline> = { entrance: ENTRANCE, replay: REPLAY };

/** The share of the chart's width over which the digits behind the line's head fade out. */
const DISSOLVE_SPAN = 0.12;
/** The chart's digits are all gone this long after the line has drawn. */
const FIELD_TAIL_MS = 150;
/** How often the digits change (ms). */
const TICK_MS = 60;

export type DecodeMode = 'entrance' | 'replay';

/** One run of the decode: its mode and an id that changes for each replay (a new run restarts it). */
export interface DecodeRun {
  mode: DecodeMode;
  id: number;
}

/** The chart's drawing box (viewBox units) and plot area, as in ClientPortal.tsx. */
export interface ChartGeometry {
  width: number;
  height: number;
  plotTop: number;
  plotBottom: number;
  max: number;
}

export interface DecodeData {
  /** The KPI tiles' final texts, as they will stand (e.g. "18,420", "1m 44s"). */
  kpis: readonly string[];
  /** The chart's values, one per day. */
  series: readonly number[];
}

interface DecodeTargets {
  /** For the in-view check (the loop pauses while the section is off screen). */
  rootRef: RefObject<Element | null>;
  /** The chart's overlay canvas (aria-hidden), over the chart's SVG. */
  canvasRef: RefObject<HTMLCanvasElement | null>;
  /** The KPI tiles' code spans (aria-hidden, empty in React: only this hook writes their text). */
  kpiRefs: RefObject<(HTMLElement | null)[]>;
  data: DecodeData;
  geometry: ChartGeometry;
  /** Called once when a run's loop ends by itself (not when it is cut off or replaced). */
  onEnd?: (run: DecodeRun) => void;
}

/**
 * Runs the decode while `run` is set (the first entrance of a page view, or a replay after the
 * visitor chose a campaign), on that run's timeline from the moment the run starts: one
 * requestAnimationFrame loop writes the KPI code spans' text (only when it changes, every
 * TICK_MS) and draws the chart's digits on one small canvas. A new run (another mode or id)
 * stops the one under way and starts afresh. Paused while the section is off screen (time keeps
 * running, so it stays in step with the CSS); stops for good at the timeline's end (then calls
 * `onEnd`), on `run` turning null or changing, and on unmount, and clears up. No React state is
 * touched per frame.
 */
export function useBinaryDecode(
  run: DecodeRun | null,
  { rootRef, canvasRef, kpiRefs, data, geometry, onEnd }: DecodeTargets,
) {
  const latest = useRef({ data, geometry, onEnd });
  useEffect(() => {
    latest.current = { data, geometry, onEnd };
  });
  const mode = run?.mode ?? null;
  const id = run?.id ?? 0;

  useEffect(() => {
    if (!mode) return;
    const timeline = TIMELINES[mode];
    const fieldEnd = timeline.drawAt + timeline.drawMs + FIELD_TAIL_MS;
    const { data: { kpis, series }, geometry: chartBox } = latest.current;
    const codes = kpiRefs.current ?? [];
    const canvas = canvasRef.current;
    let field = canvas ? createChartField(canvas, series, chartBox, timeline) : null;
    const start = performance.now();
    let frame = 0;
    let visible = true;
    let ended = false;
    let lastTick = -1;

    const step = (now: number) => {
      frame = 0;
      const t = now - start;
      const tick = Math.floor(t / TICK_MS);
      if (tick !== lastTick) {
        lastTick = tick;
        codes.forEach((code, index) => {
          const final = kpis[index];
          if (!code || final === undefined) return;
          const next = kpiCode(final, t, index, timeline);
          if (code.textContent !== next) code.textContent = next;
        });
        field?.scramble();
      }
      if (field && t >= fieldEnd) {
        // The digits are all gone: clear the canvas once and stop drawing it.
        field.clear();
        field = null;
      }
      field?.draw(t);
      if (t >= timeline.endMs) {
        ended = true;
        latest.current.onEnd?.({ mode, id });
        return;
      }
      if (visible) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);

    const root = rootRef.current;
    let observer: IntersectionObserver | undefined;
    if (root && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        visible = entry.isIntersecting;
        if (visible && !frame && !ended) frame = requestAnimationFrame(step);
      });
      observer.observe(root);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      field?.clear();
      codes.forEach((code) => {
        if (code) code.textContent = '';
      });
    };
  }, [mode, id, rootRef, canvasRef, kpiRefs]);
}

/** A KPI's text at time t: nothing before its digits start, then random bits, resolving left to right. */
function kpiCode(final: string, t: number, index: number, timeline: Timeline): string {
  if (t < timeline.kpiCodeAt + index * timeline.kpiStep) return '';
  const progress = (t - (timeline.kpiResolveAt + index * timeline.kpiResolveStep)) / timeline.kpiResolveMs;
  const resolved = Math.max(0, Math.min(final.length, Math.floor(progress * final.length)));
  let text = final.slice(0, resolved);
  for (let position = resolved; position < final.length; position += 1) text += randomBit();
  return text;
}

function randomBit(): string {
  return Math.random() < 0.5 ? '0' : '1';
}

/** Ease in-out (cubic), close to the line's `--ease-in-out` draw. */
function easeInOut(value: number): number {
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
}

/** How far the line's head has come (0 to 1 over the chart; a little beyond after, so the last digits go too). */
function drawProgress(t: number, timeline: Timeline): number {
  if (t < timeline.drawAt) return -1;
  const time = (t - timeline.drawAt) / timeline.drawMs;
  return time <= 1 ? easeInOut(time) : 1 + (time - 1);
}

interface Cell {
  x: number;
  y: number;
  /** The cell's column, as a share of the chart's width (for the dissolve). */
  share: number;
  /** The top cell of its column, on the curve: drawn stronger, so the digits trace the line. */
  head: boolean;
  appearAt: number;
  bit: string;
}

/**
 * The chart's digits: a field of 0s and 1s filling the area under the curve (so it already
 * has the chart's shape), climbing in from the bottom, flickering, then dissolving behind the
 * line's head as the real line draws through it. Drawn on the canvas at its CSS size.
 */
function createChartField(
  canvas: HTMLCanvasElement,
  series: readonly number[],
  box: ChartGeometry,
  timeline: Timeline,
) {
  const context = canvas.getContext('2d');
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!context || width === 0 || height === 0 || series.length < 2) return null;

  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const style = getComputedStyle(canvas);
  const bodyColour = style.getPropertyValue('--green-line').trim() || '#0f9d6e';
  const headColour = style.getPropertyValue('--green').trim() || '#0b6e4b';
  const cellWidth = Math.max(7, width / 36);
  const columns = Math.max(4, Math.floor(width / cellWidth));
  const columnWidth = width / columns;
  const rowHeight = columnWidth * 1.15;
  const scaleY = height / box.height;
  const plotBottom = box.plotBottom * scaleY;
  const span = box.plotBottom - box.plotTop;
  const fontSize = Math.round(columnWidth * 0.95);
  const font = `600 ${fontSize}px ${style.fontFamily || 'monospace'}`;

  const cells: Cell[] = [];
  for (let column = 0; column < columns; column += 1) {
    const share = (column + 0.5) / columns;
    const position = share * (series.length - 1);
    const left = series[Math.floor(position)] ?? 0;
    const right = series[Math.ceil(position)] ?? left;
    const value = left + (right - left) * (position - Math.floor(position));
    const curveY = (box.plotBottom - (Math.min(value, box.max) / box.max) * span) * scaleY;
    const jitter = Math.random() * timeline.chartJitterMs;
    let head = true;
    for (let y = rowHeight / 2; y <= plotBottom; y += rowHeight) {
      if (y < curveY - rowHeight * 0.35) continue;
      // Bottom rows first: each column climbs up to the curve.
      const climb = 1 - y / plotBottom;
      cells.push({
        x: (column + 0.5) * columnWidth,
        y,
        share,
        head,
        appearAt: timeline.chartCodeAt + jitter + climb * (timeline.chartCodeInMs - timeline.chartJitterMs),
        bit: randomBit(),
      });
      head = false;
    }
  }

  return {
    scramble() {
      for (const cell of cells) if (Math.random() < 0.3) cell.bit = randomBit();
    },
    draw(t: number) {
      context.clearRect(0, 0, width, height);
      context.font = font;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const progress = drawProgress(t, timeline);
      for (const cell of cells) {
        if (t < cell.appearAt) continue;
        const fadeIn = Math.min(1, (t - cell.appearAt) / 120);
        const gone = Math.min(1, Math.max(0, (progress - cell.share) / DISSOLVE_SPAN));
        const alpha = fadeIn * (1 - gone) * (cell.head ? 0.95 : 0.5);
        if (alpha < 0.02) continue;
        context.globalAlpha = alpha;
        context.fillStyle = cell.head ? headColour : bodyColour;
        context.fillText(cell.bit, cell.x, cell.y);
      }
      context.globalAlpha = 1;
    },
    clear() {
      context.clearRect(0, 0, width, height);
    },
  };
}
