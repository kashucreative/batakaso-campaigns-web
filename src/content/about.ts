import chip from '../assets/about/about-chip.webp';
import compass from '../assets/about/about-compass.webp';
import tile from '../assets/about/about-tile.webp';

/*
 * /about (AboutPage), after the owner's mock-up of 2026-12-26: one dark screen, the statement on
 * the left, and three objects on the table, each with a leader line to what it stands for.
 * The eyebrow, the statement and each discipline's title and line are the mock-up's, verbatim.
 */

/** A point on the scene, in the scene's own units (ABOUT_SCENE wide and high). */
export type ScenePoint = readonly [x: number, y: number];

export interface AboutDiscipline {
  key: 'strategy' | 'creative' | 'development';
  title: string;
  text: string;
  /**
   * What shows when the object is pointed at (or tapped, or its text focused): a few words on
   * what the discipline covers.
   * TODO(owner): draft, written from what the site says elsewhere; replace with your own.
   */
  points: readonly string[];
  /**
   * The object: a cut-out with its shadow (see the note on the pictures below), and where it
   * lies on the scene: its box's left, top and width, in percent of the scene.
   */
  art: { src: string; width: number; height: number; left: number; top: number; span: number };
  /** The object's outline inside its box (a CSS `clip-path`): where the pointer counts. */
  outline: string;
  /** The leader line: from the dot at the object, up a short diagonal, then level to the text. */
  leader: readonly [ScenePoint, ScenePoint, ScenePoint];
  /** The text's left and top on the scene, in percent. */
  label: { left: number; top: number };
}

/**
 * The scene: the part of the mock-up (1672 x 941) from x 420 to 1607 and y 50 to 920, which holds
 * the three objects, their lines and their texts. Everything on it is placed in these units.
 */
export const ABOUT_SCENE = { width: 1187, height: 870 } as const;

/*
 * The pictures (src/assets/about/): cut from the mock-up, so they are small (the scene is 1187 px
 * wide there). Each object is a WebP with alpha that carries its own shadow: the ground was
 * estimated without the objects, and each pixel got the least alpha that explains it over that
 * ground, so the layers over `about-ground.webp` give the mock-up back. The tile and the chip are
 * parted along a line between them, so neither carries a corner of the other. `about-ground.webp` is
 * that ground, smooth, carried on 500 px past the mock-up's frame on every side and falling off
 * to the page's colour (#0d0d0d); it is saved at half size.
 * TODO(owner): the three objects at their original size (they are soft on large screens).
 */
export const about = {
  documentTitle: 'About us · Batakaso',
  eyebrow: 'About us',
  /** The statement, in the mock-up's four lines (kept on wide screens; it wraps freely when stacked). */
  title: ['We are a three-person', 'team building branded', 'games and interactive', 'campaigns.'],
  disciplines: [
    {
      key: 'strategy',
      title: 'Strategy',
      text: 'Campaign concepts, partnerships and client goals.',
      points: ['Concepts', 'Partnerships', 'Goals and KPIs', 'Prize plans'],
      art: { src: compass, width: 460, height: 386, left: 9.27, top: 0.57, span: 38.75 },
      outline: 'ellipse(41% 38% at 53% 49%)',
      leader: [
        [557, 179],
        [579, 158],
        [740, 158],
      ],
      label: { left: 65.54, top: 12.87 },
    },
    {
      key: 'creative',
      title: 'Creative',
      text: 'Game mechanics, design and brand experiences.',
      points: ['Game mechanics', 'Art direction', 'Interface design', 'Motion'],
      art: { src: tile, width: 521, height: 317, left: 19.38, top: 36.67, span: 43.89 },
      outline: 'polygon(4% 27%, 49% 1%, 75% 41%, 94% 54%, 94% 73%, 79% 86%, 65% 76%, 27% 86%)',
      leader: [
        [611, 411],
        [633, 390],
        [794, 390],
      ],
      label: { left: 70.01, top: 39.66 },
    },
    {
      key: 'development',
      title: 'Development',
      text: 'The technology behind the games.',
      points: ['Web apps', 'Receipt scanning', 'Leaderboards', 'Live results'],
      art: { src: chip, width: 422, height: 348, left: -1.43, top: 61.26, span: 35.55 },
      outline: 'polygon(9% 31%, 12% 21%, 56% 5%, 98% 52%, 98% 62%, 54% 88%, 47% 87%)',
      leader: [
        [427, 706],
        [449, 685],
        [740, 685],
      ],
      label: { left: 65.37, top: 72.53 },
    },
  ] satisfies readonly AboutDiscipline[],
} as const;
