import previewPoster from '../assets/batakaso/batakaso-preview-poster.webp';
import preview from '../assets/batakaso/batakaso-preview.mp4';

/** A quality's display glyph: a short text in the display font, or a drawn one (ShowcaseArt). */
export type ShowcaseGlyph = { kind: 'text'; text: string } | { kind: 'trophy' } | { kind: 'wizardHat' };

/** One of the game's core qualities, led by a big glyph instead of an icon. */
export interface ShowcaseQuality {
  glyph: ShowcaseGlyph;
  title: string;
  text: string;
}

/**
 * The Batakaso showcase on the home page (BatakasoShowcase): the owner's copy, verbatim. The
 * screen plays a silent web encode of `public/batakaso-own-game.mp4` (1600px wide, H.264, no
 * audio, faststart) with a WebP poster from its first second.
 */
export const batakasoShowcase = {
  id: 'batakaso',
  title: 'Batakaso',
  /** After the reveal the title's word magically turns into these in turn, then back (owner).
      TODO(owner): review copy. */
  titleMagic: ['Predict', 'Win'],
  subtitle: 'The game started before kick-off.',
  summary:
    'Fans predicted World Cup scores before the first whistle and checked the leaderboard after the last. Every match gave them another shot at points and prizes.',
  qualities: [
    { glyph: { kind: 'text', text: '$0' }, title: 'Free to play', text: 'No entry fee to join the tournament.' },
    {
      // Predicting as a bit of magic: a wizard's hat and wand.
      glyph: { kind: 'wizardHat' },
      title: 'Predict match scores',
      text: 'Choose the result before kick-off.',
    },
    {
      glyph: { kind: 'trophy' },
      title: 'Earn points and win prizes',
      text: 'Accurate predictions helped players climb the rankings.',
    },
  ] satisfies readonly ShowcaseQuality[],
  screen: {
    src: preview,
    poster: previewPoster,
    /** The recording's pixel size (sets the screen's aspect ratio). */
    width: 1600,
    height: 996,
  },
} as const;
