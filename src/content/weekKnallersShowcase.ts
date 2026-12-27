import { partners } from './partners';
import { useCases, type UseCase } from './useCases';

/*
 * The Week Knallers section on the home page (WeekKnallersShowcase): Van den Tweel's
 * price-guessing game ("the weekly flyer became a game"), dressed in the store's own brand. The layout follows
 * scratcher.io's "Your brand" section (text and checklist left; one phone with a brand kit,
 * a web address and a custom-CSS card right); the copy is our own and all of it is draft.
 */

/** One checklist item: a bold title and one line. */
export interface WeekKnallersItem {
  title: string;
  text: string;
}

/** A colour swatch of the brand kit, sampled from the game's screens. */
export interface BrandSwatch {
  name: string;
  value: string;
}

const STORE = 'Van den Tweel Supermarket';

const storeLogo = partners.find((partner) => partner.name === STORE);
if (!storeLogo) throw new Error(`weekKnallersShowcase: no partner "${STORE}"`);

const useCase: UseCase | undefined = useCases.find((entry) => entry.slug === 'week-knallers');
if (!useCase) throw new Error('weekKnallersShowcase: no use case "week-knallers"');

export const weekKnallersShowcase = {
  id: 'week-knallers',
  // TODO(owner): review copy
  eyebrow: 'Week Knallers',
  /** Two lines; the second is set in the store's purple-to-orange gradient. */
  // TODO(owner): review copy
  title: ['The weekly flyer', 'became a game.'] as const,
  // TODO(owner): review copy
  subtitle:
    'How much for a kilo of kiwis? In Week Knallers, Van den Tweel shoppers guessed the prices of the weekly specials. They played for points and prizes on the supermarket’s own website.',
  items: [
    // TODO(owner): review copy
    { title: 'The brand kit, built in', text: 'Logo, purple and orange, fonts and the folder style, on every screen.' },
    // TODO(owner): review copy
    {
      title: 'Their products, prizes and copy',
      text: "This week's folder products, the prizes and the texts, in the shoppers' own language.",
    },
    // TODO(owner): review copy
    { title: 'Their own web address', text: "The game runs on the store's own domain." },
    // TODO(owner): review copy
    {
      title: 'Custom code and features',
      text: 'A price slider, weekly rounds, points and a leaderboard, built for this campaign.',
    },
  ] satisfies readonly WeekKnallersItem[],
  /** The recording in the phone. */
  useCase,
  /** The store's logo (lotus and wordmark), white on transparent; the kit paints it purple. */
  logo: { src: storeLogo.src, width: storeLogo.width, height: storeLogo.height },
  /** The card beside the phone: the game's brand kit. */
  kit: {
    // TODO(owner): review copy
    badge: 'by Batakaso',
    /** Sampled from the game (week-knallers-poster.webp): the purple, the button's orange,
        the yellow of the title badge, the cyan of its ring, and white. */
    colours: [
      { name: 'Purple', value: '#5a2d82' },
      { name: 'Orange', value: '#f2811e' },
      { name: 'Yellow', value: '#fbd32e' },
      { name: 'Cyan', value: '#16d0e8' },
      { name: 'White', value: '#ffffff' },
    ] satisfies readonly BrandSwatch[],
    // TODO(owner): review copy
    fontSample: 'Raad de prijs.',
    // TODO(owner): review copy
    prize: 'Weekly prizes for the top of the leaderboard',
  },
  // TODO(owner): confirm the real address (placeholder)
  url: 'weekknallers.vandentweel.com',
  /** The custom-CSS card: the play button's styling (draft). */
  css: {
    comment: '/* custom CSS */',
    selector: '.play-button',
    // TODO(owner): review copy
    declarations: [
      { property: 'background', value: '#f2811e', swatch: '#f2811e' },
      { property: 'border-radius', value: '999px' },
      { property: 'font-weight', value: '800' },
    ],
  },
} as const;
