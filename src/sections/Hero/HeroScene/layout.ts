import { createRandom, hashString } from '../../../lib/random';
import { brandTarget, type HeroComposition } from './targets';

/**
 * Hero composition as data. No three.js code here: this file only describes where the
 * partner logos pop out to and how they fly there. They do not stay: after a short hang each
 * logo glides to its landing target (its slot in the partner banner at the bottom of the
 * hero, or in the mockups hero the brand logo beside a phone), and those targets are
 * measured from the page, not described here.
 *
 * Coordinates are normalised to the visible frustum at the logo's depth: x and y run from
 * -1 to 1 between the viewport edges (+y is up). `z` is world depth (positive is nearer the
 * camera) and only drives perspective and parallax; on-screen size comes from `size` alone.
 *
 * These are client logos, so at the top of the pop every logo faces the camera (tilt and yaw
 * of at most about 14 degrees), lies fully inside the viewport and stays clear of the copy.
 */
export interface LogoMarkSpec {
  id: string;
  /** `name` of the partner in `src/content/partners.ts`. */
  partner: string;
  /**
   * Id of the landing target the logo flies to while it is on screen (see targets.ts).
   * Otherwise, and by default, the logo lands in its partner's slot in the banner row. A
   * partner may appear more than once, each copy with its own target.
   */
  target?: string;
  anchor: { x: number; y: number; z: number };
  /**
   * When set, the logo's centre sits this many layout units from the top edge (anchor.y > 0)
   * or the bottom edge (anchor.y < 0) instead of at `anchor.y`. Rows then keep their distance
   * from the edge when the viewport gets taller or shorter.
   */
  edgeInset?: number;
  /** On-screen height of a logo with `displayHeight` 64, as a fraction of the layout unit. */
  size: number;
  /** Orientation at the top of the pop, Euler XYZ in radians. Keep every angle small: the logo must stay readable. */
  rotation: readonly [number, number, number];
  /** Colour of the soft halo behind the logo and of its light trail. */
  glow: 'lime' | 'white';
  /** Only shown when the viewport is at least this tall relative to its width (height / width). */
  minTallness?: number;
}

export type LayoutVariant = 'wide' | 'narrow';

/** A partner logo with `displayHeight` 64 is one object unit tall. */
export const LOGO_UNIT_HEIGHT = 64;

/** One knob for the on-screen size of every logo (and its halo and trail), on top of the per-logo `size` values. */
export const LOGO_SCALE = 0.8;

/**
 * The layout unit is the smaller of (half the viewport width x `width`) and (half the
 * viewport height x `height`). Wide: logos scale with the height, but shrink on squarer
 * windows so they still fit beside the copy. Narrow: logos scale with the width, but shrink
 * on short screens so the rows still fit above and below the copy.
 */
export const LAYOUT_UNIT: Record<LayoutVariant, { width: number; height: number }> = {
  wide: { width: 0.72, height: 1 },
  narrow: { width: 1, height: 0.45 },
};

/**
 * Wide: two clusters flank the centred copy, four logos down the left and three down the
 * right, fanned as if thrown outward from the centre and turned slightly towards it.
 *
 * Who goes where follows the banner row (the order of `partners`): the left cluster holds the
 * first four logos of the row and the right cluster the last three, and within a cluster the
 * logo whose slot is nearest the middle of the row sits lowest. Each logo then drops to the
 * row and slides along it to its slot without crossing another.
 */
const WIDE: readonly LogoMarkSpec[] = [
  {
    id: 'changes',
    partner: 'Changes',
    anchor: { x: -0.7, y: 0.69, z: 0.5 },
    size: 0.18,
    rotation: [0.05, 0.22, -0.12],
    glow: 'lime',
  },
  {
    id: 'amstel-bright',
    partner: 'Amstel Bright',
    anchor: { x: -0.755, y: 0.4, z: 1.2 },
    size: 0.18,
    rotation: [0.02, 0.24, -0.05],
    glow: 'white',
  },
  {
    id: 'bingo-bengo',
    partner: 'Bingo Bengo',
    anchor: { x: -0.79, y: -0.17, z: -0.5 },
    size: 0.18,
    rotation: [-0.03, 0.22, 0.04],
    glow: 'white',
  },
  {
    id: 'fresh-market',
    partner: 'Fresh Market Curaçao',
    anchor: { x: -0.72, y: -0.6, z: 0.8 },
    size: 0.18,
    rotation: [-0.06, 0.2, 0.11],
    glow: 'lime',
  },
  {
    id: 'ydk',
    partner: 'YDK',
    anchor: { x: 0.765, y: 0.56, z: 1 },
    size: 0.2,
    rotation: [0.05, -0.24, 0.1],
    glow: 'lime',
  },
  {
    id: 'van-den-tweel',
    partner: 'Van den Tweel Supermarket',
    anchor: { x: 0.785, y: 0.02, z: -0.3 },
    size: 0.2,
    rotation: [0, -0.22, -0.02],
    glow: 'lime',
  },
  {
    id: 'kordle',
    partner: 'Kordle',
    anchor: { x: 0.74, y: -0.54, z: 1.4 },
    size: 0.2,
    rotation: [-0.05, -0.2, -0.1],
    glow: 'white',
  },
];

/**
 * Narrow (phones and squarish or portrait viewports): the same idea turned 90 degrees. Two
 * rows of two along the top edge and one staggered row of three along the bottom, bursting
 * up and down. The rows are placed by their distance from the edge and shrink with the
 * layout unit on short screens. The second top row is dropped on very short screens, where
 * it would no longer fit above the copy.
 *
 * The bottom row holds the first three logos of the banner row, the ones whose slots are on
 * screen on a phone; the logos above have slots further right and leave past the right edge.
 */
const NARROW: readonly LogoMarkSpec[] = [
  {
    id: 'fresh-market',
    partner: 'Fresh Market Curaçao',
    anchor: { x: -0.44, y: 0.8, z: 0 },
    edgeInset: 0.47,
    size: 0.27,
    rotation: [0.04, 0.14, -0.06],
    glow: 'lime',
  },
  {
    id: 'kordle',
    partner: 'Kordle',
    anchor: { x: 0.38, y: 0.8, z: 0.6 },
    edgeInset: 0.47,
    size: 0.27,
    rotation: [0.04, -0.14, 0.05],
    glow: 'white',
  },
  {
    id: 'van-den-tweel',
    partner: 'Van den Tweel Supermarket',
    anchor: { x: -0.26, y: 0.62, z: -0.4 },
    edgeInset: 0.86,
    size: 0.27,
    rotation: [0.02, 0.1, 0.05],
    glow: 'lime',
    minTallness: 1.66,
  },
  {
    id: 'ydk',
    partner: 'YDK',
    anchor: { x: 0.35, y: 0.62, z: 0.2 },
    edgeInset: 0.86,
    size: 0.27,
    rotation: [0.02, -0.1, -0.04],
    glow: 'lime',
    minTallness: 1.66,
  },
  {
    id: 'changes',
    partner: 'Changes',
    anchor: { x: -0.6, y: -0.76, z: 0.4 },
    edgeInset: 0.68,
    size: 0.27,
    rotation: [-0.03, 0.12, 0.04],
    glow: 'lime',
  },
  {
    id: 'amstel-bright',
    partner: 'Amstel Bright',
    anchor: { x: 0.005, y: -0.84, z: 0.8 },
    edgeInset: 0.46,
    size: 0.27,
    rotation: [-0.05, 0, 0.02],
    glow: 'white',
  },
  {
    id: 'bingo-bengo',
    partner: 'Bingo Bengo',
    anchor: { x: 0.61, y: -0.76, z: -0.3 },
    edgeInset: 0.68,
    size: 0.27,
    rotation: [-0.03, -0.12, -0.04],
    glow: 'white',
  },
];

export const LOGO_LAYOUTS: Record<LayoutVariant, readonly LogoMarkSpec[]> = {
  wide: WIDE,
  narrow: NARROW,
};

const VDT = 'Van den Tweel Supermarket';
const KORDLE = 'Kordle';
const AMSTEL = 'Amstel Bright';
const BINGO = 'Bingo Bengo';
const FRESH = 'Fresh Market Curaçao';

/**
 * The mockups hero, wide: the first screen is the home page's, with the use-case phones
 * peeking up from its bottom edge where the banner was; the banner follows below. The logos
 * pop into two clusters beside the headline, as on the home page but above the phones, placed
 * by their distance from the top edge (the hero is taller than the screen). Each phone has a
 * brand logo (TEMPORARY demo mapping, `fanLogoPartners` in UseCaseFan.tsx: Kordle, Bingo Bengo,
 * Amstel Bright, Fresh Market, Van den Tweel from left to right): those five land beside their
 * phones, Changes and YDK in the banner row, where the others' own logos fade in.
 */
const MOCKUPS_WIDE: readonly LogoMarkSpec[] = [
  {
    id: 'kordle',
    partner: KORDLE,
    target: brandTarget(0, KORDLE),
    anchor: { x: -0.74, y: 1, z: 0.6 },
    // Low enough to clear the wordmark in the top-left corner.
    edgeInset: 0.33,
    size: 0.16,
    rotation: [0.05, 0.22, -0.1],
    glow: 'white',
  },
  {
    id: 'changes',
    partner: 'Changes',
    anchor: { x: -0.8, y: 1, z: -0.4 },
    edgeInset: 0.56,
    size: 0.16,
    rotation: [0.02, 0.24, -0.04],
    glow: 'lime',
  },
  {
    id: 'amstel-bright',
    partner: AMSTEL,
    target: brandTarget(2, AMSTEL),
    anchor: { x: -0.79, y: 1, z: 1.1 },
    edgeInset: 0.83,
    size: 0.14,
    rotation: [-0.02, 0.22, 0.04],
    glow: 'white',
  },
  {
    id: 'bingo-bengo',
    partner: BINGO,
    target: brandTarget(1, BINGO),
    anchor: { x: -0.8, y: 1, z: 0.3 },
    edgeInset: 1.08,
    size: 0.15,
    rotation: [-0.05, 0.2, 0.1],
    glow: 'lime',
  },
  {
    id: 'fresh-market',
    partner: FRESH,
    target: brandTarget(3, FRESH),
    anchor: { x: 0.76, y: 1, z: 0.8 },
    edgeInset: 0.37,
    size: 0.16,
    rotation: [0.05, -0.24, 0.1],
    glow: 'lime',
  },
  {
    id: 'van-den-tweel',
    partner: VDT,
    target: brandTarget(4, VDT),
    anchor: { x: 0.8, y: 1, z: -0.3 },
    edgeInset: 0.73,
    size: 0.17,
    rotation: [0, -0.22, -0.02],
    glow: 'lime',
  },
  {
    id: 'ydk',
    partner: 'YDK',
    anchor: { x: 0.75, y: 1, z: 1.2 },
    edgeInset: 1.04,
    size: 0.16,
    rotation: [-0.05, -0.2, -0.1],
    glow: 'white',
  },
];

/**
 * The mockups hero on phones: three phones (Kordle, Amstel Bright and Van den Tweel logos).
 * Two rows of two along the top edge, as on the home page: Amstel Bright and YDK, then Kòrdle
 * and Van den Tweel; those three land beside their phones. On tall screens a third row pops
 * between the headline and the phones; its logos have no phone here and land in the row.
 */
const MOCKUPS_NARROW: readonly LogoMarkSpec[] = [
  {
    id: 'amstel-bright',
    // The top row sits low enough to clear the wordmark.
    partner: AMSTEL,
    target: brandTarget(2, AMSTEL),
    anchor: { x: -0.44, y: 1, z: 0 },
    edgeInset: 0.62,
    size: 0.27,
    rotation: [0.04, 0.14, -0.06],
    glow: 'lime',
  },
  {
    id: 'ydk',
    partner: 'YDK',
    anchor: { x: 0.38, y: 1, z: 0.6 },
    edgeInset: 0.62,
    size: 0.27,
    rotation: [0.04, -0.14, 0.05],
    glow: 'lime',
  },
  {
    id: 'kordle',
    partner: KORDLE,
    target: brandTarget(0, KORDLE),
    anchor: { x: -0.3, y: 1, z: -0.4 },
    edgeInset: 1.0,
    size: 0.27,
    rotation: [0.02, 0.1, 0.05],
    glow: 'white',
  },
  {
    id: 'van-den-tweel',
    partner: VDT,
    target: brandTarget(4, VDT),
    anchor: { x: 0.35, y: 1, z: 0.2 },
    edgeInset: 1.0,
    size: 0.27,
    rotation: [0.02, -0.1, -0.04],
    glow: 'lime',
  },
  {
    id: 'changes',
    partner: 'Changes',
    anchor: { x: -0.6, y: 1, z: 0.4 },
    edgeInset: 2.66,
    size: 0.25,
    rotation: [-0.03, 0.12, 0.04],
    glow: 'lime',
    minTallness: 2,
  },
  {
    id: 'fresh-market',
    partner: FRESH,
    anchor: { x: 0.02, y: 1, z: 0.8 },
    edgeInset: 2.82,
    size: 0.25,
    rotation: [-0.05, 0, 0.02],
    glow: 'white',
    minTallness: 2,
  },
  {
    id: 'bingo-bengo',
    partner: 'Bingo Bengo',
    anchor: { x: 0.62, y: 1, z: -0.3 },
    edgeInset: 2.66,
    size: 0.25,
    rotation: [-0.03, -0.12, -0.04],
    glow: 'white',
    minTallness: 2,
  },
];

export const MOCKUPS_LAYOUTS: Record<LayoutVariant, readonly LogoMarkSpec[]> = {
  wide: MOCKUPS_WIDE,
  narrow: MOCKUPS_NARROW,
};

/** Phones and squarish or portrait viewports get the top-and-bottom composition. */
export function pickLayoutVariant(width: number, height: number): LayoutVariant {
  return width < 700 || width / height < 1.25 ? 'narrow' : 'wide';
}

/**
 * The logos to show for a viewport. The mockups composition is chosen by the page (whether
 * its fan scrolls), so its variant is passed in.
 */
export function selectLogoMarks(
  width: number,
  height: number,
  composition: HeroComposition = 'partners',
  variant: LayoutVariant = pickLayoutVariant(width, height),
): LogoMarkSpec[] {
  const layouts = composition === 'mockups' ? MOCKUPS_LAYOUTS : LOGO_LAYOUTS;
  return layouts[variant].filter((spec) => height / width >= (spec.minTallness ?? 0));
}

/**
 * Keep-out zones for the wide partners composition, in the same normalised space: the centred copy
 * the logos must stay clear of at the top of the pop. Estimated for typical viewports and checked in development
 * against each logo's whole rectangle. (The narrow composition is placed by edge distance;
 * its copy moves in normalised space with the viewport height, so it has no fixed zones. The
 * mockups compositions are checked against the page itself: the scene measures the copy,
 * the lever and the fan.)
 */
export const KEEP_OUT: readonly { label: string; x: readonly [number, number]; y: readonly [number, number] }[] = [
  { label: 'headline', x: [-0.54, 0.54], y: [-0.1, 0.38] },
  { label: 'lever', x: [-0.69, -0.52], y: [-0.45, 0.31] },
];

/** How one logo flies during the burst. Derived from its id, so it is the same on every visit. */
export interface BurstParams {
  /** Seconds after the burst starts. */
  delay: number;
  /** Seconds from launch until the logo would have come to rest at its anchor. */
  duration: number;
  /** Sideways arc of the flight path, as a fraction of the layout unit. */
  swirl: number;
  /** Extra rotation at launch (radians, Euler XYZ) that decays as the logo flies out. */
  tumble: readonly [number, number, number];
}

export function burstParams(id: string): BurstParams {
  const random = createRandom(hashString(`burst:${id}`));
  const sign = () => (random() < 0.5 ? -1 : 1);
  return {
    delay: random() * 0.2,
    duration: 1.15 + random() * 0.35,
    // One turning direction for all, so the burst reads as a single slight swirl.
    swirl: 0.07 + random() * 0.1,
    // Mostly a twist around the view axis. The tilts stay well short of a quarter turn: a flat
    // logo must never fly edge-on or show its mirrored back.
    tumble: [sign() * (0.3 + random() * 0.4), sign() * (0.35 + random() * 0.4), sign() * (1.6 + random() * 1.6)],
  };
}
