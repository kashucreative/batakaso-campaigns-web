/*
 * Shared by the eager hero code and the lazy scene. No three.js here, and keep it tiny: it is
 * part of the entry chunk.
 */

/**
 * What the hero shows besides the headline. `partners`: the partner logos land in the banner
 * row. `mockups`: the use-case phones follow the headline (their tops in the first
 * screen); the brand logos of the phones land beside them, the others in
 * the banner row below.
 */
export type HeroComposition = 'partners' | 'mockups';

/**
 * Landing target of a partner's logo beside phone `slot` (0 = leftmost) of the mockups hero.
 * Only offered while that phone is on screen and shows that partner's logo, so otherwise the
 * logo lands in the banner row. (A logo that lands in the row targets its partner's name.)
 */
export const brandTarget = (slot: number, partner: string) => `brand:${slot}:${partner}`;

/**
 * Below this width the mockups hero shows three phones instead of five and its logos take the narrow
 * composition. Must match the breakpoint in HeroPhones.module.css.
 */
export const PHONES_NARROW_QUERY = '(max-width: 599px)';
