import { bookingHref } from './contact';

/*
 * The loyalty and engagement section on the home page (LoyaltyShowcase), laid out like
 * scratcher.io's "Customer loyalty" section (text and a button left; a dotted card with an
 * illustration and icon tiles right). The structure is in place; the owner gives the details
 * later. The copy is our own and all of it is draft.
 */

/** A corner tile's icon (drawn in LoyaltyShowcase.tsx). */
export type LoyaltyTileIcon = 'heart' | 'bell' | 'return';

export interface LoyaltyTile {
  icon: LoyaltyTileIcon;
  /** What it stands for (the tiles are decorative; this is for maintainers). */
  label: string;
  /** The tile's pastel and its icon's colour. */
  tone: 'coral' | 'yellow' | 'mint';
}

export const loyaltyShowcase = {
  id: 'loyalty',
  // TODO(owner): details and copy to come
  eyebrow: 'Loyalty & engagement',
  /** The title: its lines in black, then the last words in the green-to-teal gradient. */
  // TODO(owner): details and copy to come
  title: ['Games that keep', 'customers'] as const,
  // TODO(owner): details and copy to come
  titleHighlight: 'coming back',
  // TODO(owner): details and copy to come
  summary:
    'Daily check-ins, streaks and member-only games turn one-time visitors into regulars — and bring quiet customers back to your store, app or newsletter.',
  cta: {
    // TODO(owner): details and copy to come
    label: 'Book a meeting',
    // The shared booking link (a placeholder for now, see contact.ts).
    href: bookingHref,
  },

  /** The illustration (decorative): a check-in calendar in a browser window and a stamp card on a phone. */
  // TODO(owner): details and copy to come
  calendar: {
    title: 'Daily check-in',
    streak: '9-day streak',
    weekdays: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const,
    /** Two weeks: the first `checked` days are done, the next one is today, the rest are numbered. */
    days: 14,
    checked: 9,
  },
  // TODO(owner): details and copy to come
  stamps: { title: 'Stamp card', total: 8, filled: 5, progress: '5 of 8', reward: 'Free coffee at 8', button: 'Check in' },
  /** Around the illustration: the top right, the bottom left, the bottom middle. */
  tiles: [
    { icon: 'heart', label: 'Favourite', tone: 'coral' },
    { icon: 'bell', label: 'A reminder', tone: 'yellow' },
    { icon: 'return', label: 'Coming back', tone: 'mint' },
  ] satisfies readonly LoyaltyTile[],
} as const;
