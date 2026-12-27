import type { ReactNode } from 'react';
import { createRandom, hashString } from '../../../lib/random';
import { getReelTiming, type ReelTiming, type SlotTiming } from './timing';

export interface SlotHighlight {
  /** Substring to style; every occurrence is matched. */
  match: string;
  className?: string;
}

/**
 * Draws one character as something other than text (an icon, say). The text itself is
 * unchanged: it stays what assistive technology reads, the substitute is decoration.
 */
export interface SlotSubstitute {
  /** The single character to draw differently; every occurrence is matched. */
  match: string;
  /** Shown in place of the character, in its reel and once settled. Size it in em. */
  glyph: ReactNode;
  /** What its reel cycles through while spinning, nearest the final glyph first (default: letters). */
  fillers?: readonly ReactNode[];
}

export interface SlotGlyph {
  char: string;
  /** Position among all non-whitespace characters; drives the stagger. */
  index: number;
  className: string | undefined;
  /** Filler glyphs shown below the final glyph, nearest first. */
  fillers: string[];
  timing: ReelTiming;
  /** Set when the character is drawn as something else. */
  substitute?: SlotSubstitute;
}

/** Consecutive characters sharing a className, for the static (settled) rendering. */
export interface SlotRun {
  text: string;
  className: string | undefined;
  /** Set when this run is a single substituted character. */
  substitute?: SlotSubstitute;
}

export interface SlotWord {
  glyphs: SlotGlyph[];
  runs: SlotRun[];
}

export type SlotLine = SlotWord[];

// Mid-width glyphs only: very wide (m, w) or narrow (i, l) fillers look noisy in a fixed reel window.
const LOWERCASE_POOL = Array.from('abcdeghknopqrsuvxyz');
const UPPERCASE_POOL = Array.from('ABCDEFGHKLNOPRSTUVXYZ');
const DIGIT_POOL = Array.from('0123456789');

function fillerPool(char: string): string[] {
  if (/\d/.test(char)) return DIGIT_POOL;
  if (char !== char.toLowerCase()) return UPPERCASE_POOL;
  return LOWERCASE_POOL;
}

/** Deterministic per character and position, so renders are stable and fillers never repeat back to back. */
function createFillers(char: string, index: number, count: number): string[] {
  const random = createRandom(hashString(`${index}:${char}`));
  const pool = fillerPool(char);
  const fillers: string[] = [];
  let previous = char;
  for (let k = 0; k < count; k += 1) {
    const options = pool.filter((option) => option !== previous && option !== char);
    const next = options[Math.floor(random() * options.length)] ?? char;
    fillers.push(next);
    previous = next;
  }
  return fillers;
}

function resolveClassNames(text: string, highlights: readonly SlotHighlight[]): (string | undefined)[] {
  const classNames: (string | undefined)[] = new Array(text.length).fill(undefined);
  for (const { match, className } of highlights) {
    if (!match) continue;
    let start = text.indexOf(match);
    while (start !== -1) {
      classNames.fill(className, start, start + match.length);
      start = text.indexOf(match, start + match.length);
    }
  }
  return classNames;
}

/** Splits text into lines (`\n`) and words (other whitespace) of animatable glyphs. */
export function buildSlotModel(
  text: string,
  highlights: readonly SlotHighlight[],
  timing: SlotTiming,
  substitutes: readonly SlotSubstitute[] = [],
): SlotLine[] {
  const classNames = resolveClassNames(text, highlights);
  let currentLine: SlotLine = [];
  const lines: SlotLine[] = [currentLine];
  let currentWord: SlotWord | null = null;
  let index = 0;

  for (let position = 0; position < text.length; position += 1) {
    const char = text.charAt(position);

    if (char === '\n') {
      currentLine = [];
      lines.push(currentLine);
      currentWord = null;
      continue;
    }
    if (/\s/.test(char)) {
      currentWord = null;
      continue;
    }
    if (!currentWord) {
      currentWord = { glyphs: [], runs: [] };
      currentLine.push(currentWord);
    }

    const className = classNames[position];
    const reelTiming = getReelTiming(index, timing);
    const substitute = substitutes.find((entry) => entry.match === char);
    const glyph: SlotGlyph = {
      char,
      index,
      className,
      fillers: createFillers(char, index, reelTiming.cells),
      timing: reelTiming,
    };
    if (substitute) glyph.substitute = substitute;
    currentWord.glyphs.push(glyph);

    const lastRun = currentWord.runs.at(-1);
    if (substitute) {
      currentWord.runs.push({ text: char, className, substitute });
    } else if (lastRun && !lastRun.substitute && lastRun.className === className) {
      lastRun.text += char;
    } else {
      currentWord.runs.push({ text: char, className });
    }
    index += 1;
  }

  return lines;
}
