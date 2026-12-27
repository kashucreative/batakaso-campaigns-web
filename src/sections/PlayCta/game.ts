/*
 * The rules of the closing "Pick a box" game (PlayCta), as small pure functions: the shuffle (which
 * slots swap, where each box is at every step, and the frames of its path) and which prize lands
 * in which box. No DOM and no imports, so they are easy to try out on their own (pass any
 * `() => number` in [0, 1), e.g. `createRandom(seed)` from `src/lib/random.ts`).
 */

/** How many boxes there are. */
export const BOX_COUNT = 3;
/** Swaps per shuffle, and how long each one takes (ms). */
export const SWAPS = 3;
export const SWAP_MS = 420;
/** The share of each swap's time spent resting at its end. */
export const SWAP_HOLD = 0.12;
/** Frames per swap in a box's path (straight lines between them, so its arc looks smooth). */
export const SWAP_SAMPLES = 12;

/** The pairs of slots that can swap. */
const PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [0, 2],
];

/** `count` swaps of two slots each, never the same pair twice in a row. */
export function shuffleSwaps(random: () => number, count = SWAPS): [number, number][] {
  const swaps: [number, number][] = [];
  let last = -1;
  for (let index = 0; index < count; index += 1) {
    const options = PAIRS.map((_, pair) => pair).filter((pair) => pair !== last);
    const pick = options[Math.min(options.length - 1, Math.floor(random() * options.length))]!;
    const [a, b] = PAIRS[pick]!;
    swaps.push([a, b]);
    last = pick;
  }
  return swaps;
}

/**
 * The boxes' order (box ids by slot, left to right) before the shuffle and after each swap: the
 * first entry is `order`, the last the order the shuffle ends in.
 */
export function shufflePath(order: readonly number[], swaps: readonly (readonly [number, number])[]): number[][] {
  const path = [[...order]];
  for (const [a, b] of swaps) {
    const next = [...path[path.length - 1]!];
    [next[a], next[b]] = [next[b]!, next[a]!];
    path.push(next);
  }
  return path;
}

export interface ShuffleFrame {
  /** 0–1 through the whole shuffle. */
  offset: number;
  /** Where the box is, in slots (fractional while it moves). */
  slot: number;
  /** Its arc: below 0 it passes in front (up), above 0 behind (down); 0 at rest. */
  arc: number;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The frames of one box's path through a shuffle (`path` from `shufflePath`). In a swap, the box
 * moving right passes in front, the one moving left behind; a box left out of a swap rests.
 */
export function shuffleFrames(path: readonly (readonly number[])[], box: number, samples = SWAP_SAMPLES): ShuffleFrame[] {
  const steps = path.length - 1;
  const slotIn = (order: readonly number[]) => order.indexOf(box);
  if (steps <= 0) return [{ offset: 0, slot: slotIn(path[0] ?? []), arc: 0 }, { offset: 1, slot: slotIn(path[0] ?? []), arc: 0 }];
  const frames: ShuffleFrame[] = [];
  for (let step = 0; step < steps; step += 1) {
    const from = slotIn(path[step]!);
    const to = slotIn(path[step + 1]!);
    const moving = (1 - SWAP_HOLD) / steps;
    for (let sample = 0; sample <= samples; sample += 1) {
      const progress = sample / samples;
      // Each swap's first frame is the previous swap's last one.
      if (step > 0 && sample === 0) continue;
      frames.push({
        offset: step / steps + progress * moving,
        slot: from + (to - from) * easeInOutCubic(progress),
        arc: from === to ? 0 : Math.sin(Math.PI * progress) * (to > from ? -1 : 1),
      });
    }
    frames.push({ offset: (step + 1) / steps, slot: to, arc: 0 });
  }
  return frames;
}

/**
 * Which prize is in which slot once a box is picked: the picked slot gets a random one, the
 * others get the rest, in order, left to right. Returns prize indexes by slot.
 */
export function assignPrizes(random: () => number, pickedSlot: number, prizeCount = BOX_COUNT): number[] {
  const won = Math.min(prizeCount - 1, Math.floor(random() * prizeCount));
  const rest = Array.from({ length: prizeCount }, (_, prize) => prize).filter((prize) => prize !== won);
  return Array.from({ length: prizeCount }, (_, slot) => (slot === pickedSlot ? won : rest.shift()!));
}
