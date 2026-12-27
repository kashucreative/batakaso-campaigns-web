import { bookingHref } from './contact';

/*
 * The closing call to action on the home page (PlayCta): "Pick a box", a one-tap game. Three
 * gift boxes shuffle, the visitor picks one and wins a prize (every box wins), then "Book a
 * meeting". The copy is our own and all of it is draft.
 */

export interface PlayPrize {
  /** Shown on the prize card and announced: "You won …" (it is lower-cased after "You won"). */
  title: string;
  /** On the small cards of the boxes not picked, on narrow screens. */
  short: string;
}

export const playCta = {
  id: 'play',
  /** The headline; its full stop is drawn as the green Batakaso dot. */
  // TODO(owner): review copy
  title: 'Pick a box.',
  // TODO(owner): review copy
  subline: 'One of them is yours.',
  /** The boxes' group, and each box's name. */
  // TODO(owner): review copy
  boxesLabel: 'Pick a box',
  boxLabel: (slot: number, total: number) => `Box ${slot + 1} of ${total}`,
  // TODO(owner): review copy
  boxOpenedLabel: (slot: number, total: number, prize: string, picked: boolean) =>
    `Box ${slot + 1} of ${total}, ${picked ? 'your pick' : 'opened'}: ${prize}`,
  /** The small link to booking, there until a box is picked (no need to play first). */
  // TODO(owner): review copy
  talk: { lead: 'Rather talk right away?', label: 'Book a meeting', href: bookingHref },

  /** One for each box. Whatever is picked, the visitor wins one of these. */
  prizes: [
    // TODO(owner): confirm offer — visitors will expect it
    { title: 'A free game concept for your brand', short: 'Game concept' },
    // TODO(owner): confirm offer — visitors will expect it
    { title: 'A free 30-min strategy session', short: 'Strategy session' },
    // TODO(owner): confirm offer — visitors will expect it
    { title: 'A playable demo of your game idea', short: 'Playable demo' },
  ] satisfies readonly PlayPrize[],

  result: {
    // TODO(owner): review copy
    won: 'You won',
    /** The heading after the pick (its full stop is the dot again), and the line under it. */
    // TODO(owner): review copy
    title: 'Spoiler: every box wins.',
    // TODO(owner): review copy
    body: 'That’s how a good game feels.',
    // TODO(owner): review copy
    book: 'Book a meeting',
    bookHref: bookingHref,
    // TODO(owner): review copy
    claim: 'Claim your prize — let’s build your game.',
    // TODO(owner): review copy
    again: 'Shuffle again',
  },

  /** For screen readers (a polite live region): only the outcome. */
  // TODO(owner): review copy
  announce: (prize: string) => `You won ${prize.charAt(0).toLowerCase()}${prize.slice(1)}. Every box wins.`,
} as const;
