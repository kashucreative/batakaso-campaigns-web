import apple from '../assets/vdt/apple.webp';
import baguette from '../assets/vdt/baguette.webp';
import basket from '../assets/vdt/basket.webp';
import chips from '../assets/vdt/chips.webp';
import lettuce from '../assets/vdt/lettuce.webp';
import milk from '../assets/vdt/milk.webp';
import orangeJuice from '../assets/vdt/orange-juice.webp';
import { partners } from './partners';
import { useCases, type UseCase } from './useCases';

/*
 * Not shown on the home page `/` for now (VdtShowcase is kept but not rendered).
 * The Van den Tweel section on the home page (VdtShowcase), after the owner's draft: the
 * owner's copy, verbatim. Images are cut-outs (WebP with alpha, about twice their display
 * size) in `src/assets/vdt/`. To add one: encode it there, import it here and set `src`.
 */

/** One campaign: its phone recording and its text beside the phones (a lead, then a body). */
export interface VdtCampaign {
  useCase: UseCase;
  name: string;
  line: string;
  body: string;
}

/**
 * A product inside the basket, drawn over the basket's inside and under its front wall, so only
 * its top shows above the front rim. `x` (its left edge) and `width` are percentages of the basket's width, `y` (its top
 * edge) of the basket's height, from its top: negative stands out above it. Later items are in
 * front of earlier ones. Without `src` it is not drawn.
 */
export interface BasketItem {
  id: string;
  src?: string;
  /** Pixel size of the image (sets its aspect ratio). */
  imageWidth?: number;
  imageHeight?: number;
  x: number;
  y: number;
  width: number;
  /** Degrees. */
  rotate?: number;
  /** Mirrors the image, e.g. so its light falls from the same side as the others'. */
  flip?: boolean;
}

/**
 * A prop floating around the scene (fruit, a carton, the price tag). `drawn: 'priceTag'` draws
 * the price tag (no image needed); any other prop needs `src`, and without it is not drawn at
 * all, so a missing photo never shows. Positions are CSS lengths from the row's box (the
 * phones' row), e.g. `{ left: '-2%', bottom: '4%' }`; `width` a CSS length.
 */
export interface VdtProp {
  id: string;
  src?: string;
  drawn?: 'priceTag';
  /** Pixel size of the image (sets its aspect ratio). */
  imageWidth?: number;
  imageHeight?: number;
  position: { top?: string; right?: string; bottom?: string; left?: string };
  width: string;
  /** Degrees. */
  rotate?: number;
  /** Left out below 900px (phones and small tablets), where there is less room. */
  wideOnly?: boolean;
}

const STORE = 'Van den Tweel Supermarket';

const storeLogo = partners.find((partner) => partner.name === STORE);
if (!storeLogo) throw new Error(`vdtShowcase: no partner "${STORE}"`);

function findUseCase(slug: string): UseCase {
  const found = useCases.find((useCase) => useCase.slug === slug);
  if (!found) throw new Error(`vdtShowcase: no use case "${slug}"`);
  return found;
}

/**
 * The products in the basket, back to front, packed like a real full basket (about 40cm wide):
 * true to scale (a 24cm milk carton, a 60cm baguette...), sunk in so the front wall hides
 * their lower half, leaning and overlapping. The phones cover the basket's sides, so the
 * middle is what shows; the rest may be cut away.
 */
const basketItems: readonly BasketItem[] = [
  { id: 'baguette', src: baguette, imageWidth: 560, imageHeight: 687, x: 14, y: -80, width: 62, rotate: 12 },
  { id: 'milk', src: milk, imageWidth: 300, imageHeight: 734, x: 25, y: -30, width: 24, rotate: -10 },
  { id: 'chips', src: chips, imageWidth: 300, imageHeight: 472, x: 37, y: -34, width: 42, rotate: 7 },
  { id: 'orange-juice', src: orangeJuice, imageWidth: 240, imageHeight: 743, x: 60, y: -14, width: 16, rotate: 7 },
  { id: 'lettuce', src: lettuce, imageWidth: 440, imageHeight: 362, x: 16, y: 8, width: 42, rotate: -8 },
  { id: 'apple', src: apple, imageWidth: 300, imageHeight: 317, x: 51, y: 17, width: 17.5, rotate: 12 },
];

/** Props floating around the row: none for now (every product is in the basket). */
const props: readonly VdtProp[] = [];

export const vdtShowcase = {
  id: 'van-den-tweel',
  store: STORE,
  title: 'Games for the weekly shop',
  summary: 'Two interactive campaigns that bring more fun to the supermarket experience.',
  /** The store's logo (lotus and wordmark), white on transparent; shown dark on the white. */
  logo: { src: storeLogo.src, width: storeLogo.width, height: storeLogo.height },
  /** Pick'n Win on the left, Week Knallers on the right. */
  campaigns: [
    // TODO(owner): review copy (the bodies are drafts, written from what the game screens show).
    {
      useCase: findUseCase('summer-pick-n-win'),
      name: "Summer Pick'n Win",
      line: 'Shop, pick a basket and win prizes.',
      body: 'Spend XCG 50 or more and scan your receipt to get a ticket for the draw. Then pick one of the baskets to see if you won instantly. Watching a short video earns an extra ticket, with a TUI flight among the prizes.',
    },
    {
      useCase: findUseCase('week-knallers'),
      name: 'Week Knallers',
      line: 'Guess the price of weekly supermarket products.',
      body: 'Every week a new set of products from the folder. Players guess each exact price with a slider, earn a point per product and two for the bonus, and climb the weekly leaderboard.',
    },
  ] satisfies readonly VdtCampaign[],
  /** The store's basket (the owner's cut-out), between the phones. */
  basket: { src: basket, width: 820, height: 364 },
  basketItems,
  props,
} as const;
