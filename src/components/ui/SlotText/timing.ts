export interface SlotTiming {
  /** Delay between successive reels starting to spin (ms). */
  stagger: number;
  /** Spin duration of the first reel (ms). */
  duration: number;
  /** Extra spin time per subsequent reel, so reels stop one after another (ms). */
  durationStep: number;
  /** Filler glyphs on the first reel. Later reels get proportionally more so the spin speed stays even. */
  cells: number;
}

export const DEFAULT_SLOT_TIMING: SlotTiming = {
  stagger: 22,
  duration: 620,
  durationStep: 40,
  cells: 8,
};

/** Fraction of a reel's duration at which it reaches its overshoot; keep in sync with `reelSpin` keyframes. */
const LAND_PROGRESS = 0.84;
/** Length of the landing glow (ms); keep in sync with `.glyph` in SlotText.module.css. */
const LAND_GLOW_MS = 600;

export interface ReelTiming {
  delay: number;
  duration: number;
  cells: number;
  /** Moment the reel visually lands (ms from sequence start). */
  landAt: number;
}

export function getReelTiming(index: number, timing: SlotTiming): ReelTiming {
  const delay = index * timing.stagger;
  const duration = timing.duration + index * timing.durationStep;
  return {
    delay,
    duration,
    cells: Math.max(1, Math.round((timing.cells * duration) / timing.duration)),
    landAt: delay + Math.round(duration * LAND_PROGRESS),
  };
}

export function countGlyphs(text: string): number {
  return text.replace(/\s/g, '').length;
}

function getLastReelTiming(text: string, timing: Partial<SlotTiming>): ReelTiming | null {
  const glyphCount = countGlyphs(text);
  if (glyphCount === 0) return null;
  return getReelTiming(glyphCount - 1, { ...DEFAULT_SLOT_TIMING, ...timing });
}

/**
 * Moment the last reel stops: it reaches its landing position, with the small
 * settle-back still to come (ms from sequence start). This is the visible "clunk".
 */
export function getSlotTextStopTime(text: string, timing: Partial<SlotTiming> = {}): number {
  const last = getLastReelTiming(text, timing);
  return last ? last.landAt : 0;
}

/** Moment the last reel comes to rest (ms from sequence start). Its landing glow is still fading then. */
export function getSlotTextLandingTime(text: string, timing: Partial<SlotTiming> = {}): number {
  const last = getLastReelTiming(text, timing);
  return last ? last.delay + last.duration : 0;
}

/** Total length of the sequence: until the last reel has stopped and its landing glow has faded (ms). */
export function getSlotTextDuration(text: string, timing: Partial<SlotTiming> = {}): number {
  const last = getLastReelTiming(text, timing);
  return last ? Math.max(last.delay + last.duration, last.landAt + LAND_GLOW_MS) : 0;
}
