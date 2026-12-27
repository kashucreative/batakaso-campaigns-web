import type { BookingField, BookingProblem } from '../lib/booking';

/*
 * The booking popup (src/components/booking), opened by every "Book a meeting" link. Two versions:
 * `game` (the form plays like one of our games: levels, points, achievements) and `direct` (one
 * clear screen that sells, then asks). All copy is draft.
 * TODO(owner): review copy (all of this file).
 */

export type BookingVariant = 'game' | 'direct';

/** The version a page view starts on; `?booking=direct` or `?booking=game` overrides it. */
export const defaultBookingVariant: BookingVariant = 'game';

/** The first name in what the visitor typed ("Ana Maria Lopez" -> "Ana"), for friendly lines. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0]?.slice(0, 40) ?? '';
}

const errors: Record<BookingField, Partial<Record<BookingProblem, string>>> = {
  name: { required: 'Tell us your name.', tooLong: 'That name is too long (100 characters at most).' },
  email: {
    required: 'We need an email to reply to.',
    email: 'That email doesn’t look right. Check it once more?',
    tooLong: 'That email is too long.',
  },
  phone: {
    phone: 'Use digits, spaces and + - ( ) only: 6 to 20 of them.',
    tooLong: 'That number is too long.',
  },
  message: { tooLong: 'That’s more than 2,000 characters. Keep the rest for the call?' },
};

export const booking = {
  /** The dialog's accessible name. */
  title: 'Book a meeting',
  close: 'Close',

  /**
   * The temporary version switch at the top left of the popup.
   * TODO(owner): remove once a version is chosen (the switch in BookingDialog.tsx as well).
   */
  switcher: { label: 'Version', group: 'Popup version (temporary preview)', game: 'Game', direct: 'Direct' },

  fields: {
    name: { label: 'Name', placeholder: 'Your name' },
    email: { label: 'Email', placeholder: 'you@yourbrand.com' },
    phone: { label: 'Phone', placeholder: 'Your phone number' },
    message: { label: 'Message', placeholder: 'Your brand, your goal, your timing…' },
    optional: 'optional',
  },

  error: (field: BookingField, problem: BookingProblem) => errors[field][problem] ?? 'Check this field.',
  /** Under the message once it is near its limit. */
  charactersLeft: (left: number) => `${left.toLocaleString('en-US')} characters left`,
  /** The message's hint shows once this few characters are left. */
  charactersLeftFrom: 200,
  /** When the request could not be sent (network or server). */
  submitError: 'That didn’t go through. Check your connection and try again.',
  /** Shown on the busy button. */
  sending: 'Sending…',

  game: {
    /** Visually hidden heading (the dialog's name). */
    title: 'Book a meeting',
    intro: 'This form plays like our games do.',
    level: (level: number, total: number) => `Level ${level} of ${total}`,
    finalLevel: 'Final round',
    won: 'Level complete',
    points: (points: number) => `${points.toLocaleString('en-US')} pts`,
    progressLabel: (done: number, total: number) => `${done} of ${total} levels cleared`,
    /** Points per level cleared with an answer (a skip scores nothing), and the bonus for booking. */
    stepPoints: 250,
    bonusPoints: 1000,
    bonus: 'Meeting bonus',
    achievement: 'Achievement',
    steps: {
      name: {
        question: () => 'Player one, what’s your name?',
        achievement: 'New player joined',
      },
      email: {
        question: (name: string) => (name ? `Nice, ${name}. Where can we send your game plan?` : 'Where can we send your game plan?'),
        achievement: 'Sign-up collected',
      },
      phone: {
        question: (name: string) => (name ? `Want a call, ${name}? Drop your number.` : 'Want a call? Drop your number.'),
        achievement: 'First-party data unlocked',
      },
      message: {
        question: () => 'Tell us about your campaign.',
        lead: 'Tap a goal, write your own, or both.',
        achievement: 'Insight gathered',
      },
    } satisfies Record<BookingField, { question: (name: string) => string; achievement: string; lead?: string }>,
    /** Quick picks on the message step: what our games do for a brand. Each adds (or removes) a line. */
    chips: ['Win more sign-ups', 'Collect customer data', 'Bring players back', 'Sell more in store'],
    chipsLabel: 'Quick picks',
    next: 'Next',
    review: 'Review my entry',
    back: 'Back',
    skip: 'Skip',
    enterHint: 'or press Enter',
    submitHint: (modifier: string) => `${modifier} + Enter to continue`,
    summary: {
      title: 'Your entry.',
      lead: 'Check it, then claim your meeting.',
      edit: (label: string) => `Edit ${label.toLowerCase()}`,
      editShort: 'Edit',
      skipped: 'Skipped',
      submit: 'Book my meeting',
    },
    success: {
      title: 'Meeting unlocked.',
      score: 'Final score',
      pitch: 'You just played your way through a form. Imagine what your customers will do.',
      next: 'We’ll be in touch within one working day.', // TODO(owner): confirm the promise
      close: 'Close',
    },
    announce: {
      step: (level: string, achievement?: string, points?: number) =>
        [achievement && `${achievement}, plus ${points} points.`, level].filter(Boolean).join(' '),
      summary: 'Final round: check your entry, then book your meeting.',
      success: (points: number) =>
        `Meeting unlocked. Final score ${points.toLocaleString('en-US')} points. We’ll be in touch within one working day.`,
    },
  },

  direct: {
    headline: 'Let’s make your next campaign playable.',
    benefits: [
      { title: 'Sign-ups that stick', text: 'People opt in because they want to play, not because a form told them to.' },
      { title: 'First-party data you own', text: 'Names, emails and preferences, collected with consent.' },
      { title: 'Players who come back', text: 'Daily games and leaderboards, with every result in your own client portal.' },
    ],
    /**
     * A small "live" campaign card that counts up as the popup opens (a nod to the client portal).
     * TODO(owner): these are placeholders and must be real figures before launch.
     */
    dashboard: {
      label: 'Example campaign',
      live: 'Live',
      groupLabel: 'Example campaign, illustrative figures',
      stats: [
        { label: 'Players', value: 12480, suffix: '' },
        { label: 'Sign-ups', value: 4215, suffix: '' },
        { label: 'Opt-in rate', value: 34, suffix: '%' },
      ],
      note: 'Illustrative figures',
    },
    promise: 'Reply within one working day', // TODO(owner): confirm the promise
    form: {
      title: 'Book a meeting',
      lead: 'Tell us a little. We’ll come back with ideas.',
      submit: 'Book a meeting',
      /** TODO(owner): privacy wording (and a link to a privacy page once there is one). */
      reassurance: 'No spam. We only use this to contact you about your meeting.',
    },
    success: {
      title: (name: string) => (name ? `Thanks, ${name}.` : 'Thanks.'),
      lead: 'Your request is in. Here’s what happens next:',
      steps: [
        'We reply within one working day.', // TODO(owner): confirm the promise
        'A 30-minute call about your goals.',
        'You get a game concept for your brand.',
      ],
      close: 'Close',
      announce: (name: string) =>
        `${name ? `Thanks, ${name}.` : 'Thanks.'} Your request is in. We reply within one working day.`,
    },
  },
} as const;
