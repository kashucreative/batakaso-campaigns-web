/**
 * The benefits board: a word-guessing board reading "Built for goals". "Built for" is solved
 * from the start; the five letters of "goals" turn over on scroll, one per benefit.
 */
export const benefitsBoard = {
  solved: 'Built for',
  hidden: 'goals',
} as const;

export interface Benefit {
  id: string;
  /** Its letter of `benefitsBoard.hidden` (upper case), in order: the pillars spell it. */
  letter: string;
  /** The pillar, starting with `letter`. */
  title: string;
  /** One line under it. */
  text: string;
}

/** The five pillars as an acrostic on GOALS. Draft copy; the owner may reword it. */
export const benefits: readonly Benefit[] = [
  {
    id: 'insight',
    letter: 'G',
    title: 'Gather insight',
    text: 'Learn what customers want through quizzes and polls they enjoy.',
  },
  {
    id: 'opt-ins',
    letter: 'O',
    title: 'Opt-ins',
    text: 'Grow a list of people who opted in, with consent you own.',
  },
  {
    id: 'attention',
    letter: 'A',
    title: 'Attention',
    text: 'Give people a reason to spend minutes, not seconds, with your brand.',
  },
  {
    id: 'loyalty',
    letter: 'L',
    title: 'Loyalty',
    text: 'Bring people back every day with calendars, streaks and leaderboards.',
  },
  {
    id: 'sales',
    letter: 'S',
    title: 'Sales',
    text: 'Turn players into buyers with prizes and codes worth claiming.',
  },
];

// The board and the pillars must agree, letter for letter.
{
  const spelled = benefits.map((benefit) => benefit.letter).join('');
  if (spelled !== benefitsBoard.hidden.toUpperCase()) {
    throw new Error(`benefits: the letters spell "${spelled}", not "${benefitsBoard.hidden.toUpperCase()}"`);
  }
}

/**
 * The runner track under the pillars, left to right: one entry per step. Word groups float on
 * their own (no line); blank steps are plain lines. Two heights: `high` and `low`. `move` is
 * what the runner does there:
 * - `run`: a blank line he runs on (no `text`); the last step is the finish, with the flag;
 * - `hang`: words he hangs under, hand over hand (always `high`, so he has room below);
 * - `jumpOver`: words he clears in one arc without touching (not first or last);
 * - `runOnWords`: words he runs along the top of.
 * Consecutive word steps with the same height and move read on, a word space apart, and the
 * runner carries straight on along them. Each word lights up as he reaches it (derived, not
 * set here). Rearrange freely: lengths, heights and jumps follow from this list (always one
 * row). On phones the blank lines at either end are left out (`withoutBlankEnds`). Read in
 * order, the texts form `benefitsSentence`.
 */
export type TrackMove = 'run' | 'hang' | 'jumpOver' | 'runOnWords';

export interface TrackStep {
  text?: string;
  level: 'high' | 'low';
  move: TrackMove;
}

export const benefitsTrack: readonly TrackStep[] = [
  { level: 'low', move: 'run' },
  { text: 'Every game', level: 'high', move: 'hang' },
  { text: 'we make', level: 'high', move: 'hang' },
  { text: 'serves a goal', level: 'low', move: 'runOnWords' },
  { text: 'you can measure.', level: 'low', move: 'runOnWords' },
  { level: 'high', move: 'run' },
];

/** The track without its blank lines at either end (phones); the whole track if no words. */
export function withoutBlankEnds(track: readonly TrackStep[]): readonly TrackStep[] {
  let first = 0;
  let last = track.length;
  while (first < last && track[first]?.move === 'run') first += 1;
  while (last > first && track[last - 1]?.move === 'run') last -= 1;
  return first < last ? track.slice(first, last) : track;
}

// A blank step has no text, every other move needs some (not just spaces); he hangs only under
// high words; the runner needs somewhere to start and land (no `jumpOver` first or last, also
// on phones, where the blank ends are left out) and at least one line.
{
  for (const step of benefitsTrack) {
    const hasText = Boolean(step.text?.trim());
    if ((step.move === 'run') === hasText) {
      throw new Error(`benefitsTrack: a "${step.move}" step ${hasText ? 'cannot have' : 'needs'} text`);
    }
    if (step.move === 'hang' && step.level !== 'high') {
      throw new Error(`benefitsTrack: "${step.text}" is a "hang" step, so it must be "high"`);
    }
  }
  for (const track of [benefitsTrack, withoutBlankEnds(benefitsTrack)]) {
    const ends = [track[0], track[track.length - 1]];
    if (ends.some((step) => step?.move === 'jumpOver')) {
      throw new Error('benefitsTrack: a "jumpOver" step cannot be the first or the last (also without the blank ends)');
    }
  }
  if (!benefitsTrack.some((step) => step.move === 'run')) {
    throw new Error('benefitsTrack: needs at least one "run" step (a line)');
  }
}

/**
 * Words on the track that light up in the accent green (the colour of the lines and the
 * runner) instead of white. Matched per word, ignoring case and punctuation.
 */
export const benefitsAccentWords: readonly string[] = ['goal', 'measure'];

/**
 * Phones: the sentence in big lines that the runner comes down, instead of the one row (see
 * buildStairsGeometry in RunnerTrack.tsx). Lines that each run on at least 1.8em past the one
 * above start flush left and he runs along them; otherwise their ends step down to the right
 * like stairs. The same words as the track, in order; punctuation is free. He ends standing on
 * the last character. (Owner, 2026-12-28: these two lines.)
 */
export const benefitsPhoneLines: readonly string[] = ['Every game we make', 'serves a goal you can measure.'];

/** The track's words as one sentence, for assistive technology. */
export const benefitsSentence = benefitsTrack
  .map((step) => step.text)
  .filter((text): text is string => Boolean(text))
  .join(' ');

// The phone lines must spell the track's sentence (letters and digits only).
{
  const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (bare(benefitsPhoneLines.join(' ')) !== bare(benefitsSentence)) {
    throw new Error('benefitsPhoneLines: the lines do not spell the same words as benefitsTrack');
  }
}
