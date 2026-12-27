import kordlePoster from '../assets/use-cases/kordle-poster.webp';
import kordle from '../assets/use-cases/kordle.mp4';
import summerPickNwinPoster from '../assets/use-cases/summer-pick-n-win-poster.webp';
import summerPickNwin from '../assets/use-cases/summer-pick-n-win.mp4';
import weekKnallersPoster from '../assets/use-cases/week-knallers-poster.webp';
import weekKnallers from '../assets/use-cases/week-knallers.mp4';
import type { ScreenClip } from '../components/ui/PhoneScreen';

export interface UseCase {
  /** Stable id, and the path segment of the future detail page (/use-cases/<slug>). */
  slug: string;
  /** Name of the game or campaign. */
  title: string;
  client: string;
  /** The client's entry in `partners.ts` (its `name`), for its logo. Omit when the client is not a listed partner. */
  partner?: string;
  /** Short kind of experience. */
  category: string;
  /** Screen recording, shown inside a phone. */
  clip: ScreenClip;
}

// Category lines are drafts written from what the recordings show; replace with the owner's text.
export const useCases: readonly UseCase[] = [
  {
    slug: 'summer-pick-n-win',
    title: "Summer Pick'n Win",
    client: 'Van den Tweel Supermarket',
    partner: 'Van den Tweel Supermarket',
    category: 'Pick a basket, win instantly',
    clip: { src: summerPickNwin, poster: summerPickNwinPoster, width: 540, height: 960 },
  },
  {
    slug: 'week-knallers',
    title: 'Week Knallers',
    client: 'Van den Tweel Supermarket',
    partner: 'Van den Tweel Supermarket',
    category: 'Guess the price, climb the leaderboard',
    clip: { src: weekKnallers, poster: weekKnallersPoster, width: 540, height: 960 },
  },
  {
    slug: 'kordle',
    title: 'Kòrdle',
    client: 'Kòrdle',
    partner: 'Kordle',
    category: 'Guess the daily word in Papiamentu',
    clip: { src: kordle, poster: kordlePoster, width: 540, height: 960 },
  },
];
