import caracara from '../assets/kordle/caracara-flying-v2.webp';
import leaderboardPoster from '../assets/use-cases/kordle-leaderboard-poster.webp';
import leaderboard from '../assets/use-cases/kordle-leaderboard.mp4';
import type { ScreenClip } from '../components/ui/PhoneScreen';
import { bookingHref } from './contact';

/*
 * The Kòrdle section on the home page (KordleShowcase), laid out like scratcher.io's
 * "Competitions & giveaways" section, mirrored (one phone with white cards on its left; text and a
 * button right). The copy is our own (the same message as that section, in other words) and all
 * of it is draft; the text is about contests in general, Kòrdle is the example in the phone.
 */

/** How a letter in a guess scored: in the right place, in the word elsewhere, or not in it. */
export type KordleMark = 'correct' | 'present' | 'absent';

export interface KordleGuess {
  /** Five letters. */
  word: string;
  /** One mark per letter. */
  marks: readonly KordleMark[];
}

/**
 * The leaderboard recording in the phone: the owner's `public/kordle-leaderboard-mockup.mp4`
 * (1080 x 1920, kept as the original), encoded like the other phone clips: 540 x 960, silent
 * H.264, CRF 23, `+faststart`; the still is the frame at 0.4 s (WebP, quality 82). To redo:
 * `ffmpeg -i public/kordle-leaderboard-mockup.mp4 -vf scale=540:-2:flags=lanczos -c:v libx264
 * -preset slow -crf 23 -pix_fmt yuv420p -an -movflags +faststart
 * src/assets/use-cases/kordle-leaderboard.mp4`.
 */
const leaderboardClip: ScreenClip = { src: leaderboard, poster: leaderboardPoster, width: 540, height: 960 };

/**
 * The divider above the section: the owner's cartoon caracara (Kòrdle's bird) in flight,
 * decorative. Second version: the owner's 1536 x 1024 drawing on plain white (no alpha). The
 * white background was keyed out (near-white pixels connected to the border, with a soft
 * anti-aliased rim), cropped to the bird, resized to 340 x 226 (premultiplied, Lanczos; about
 * twice its largest size on screen, 170 px wide), WebP quality 90 with alpha, about 21 kB.
 * (The first version, `caracara-flying.webp`, is kept on disk but no longer used.)
 */
const divider = { src: caracara, width: 340, height: 226 } as const;

export const kordleShowcase = {
  id: 'kordle',
  // The text speaks about contests and giveaways in general; Kòrdle shows only in the visual
  // (the phone and its leaderboard), at the owner's request.
  // TODO(owner): TEMPORARY. This is scratcher.io's own text, copied verbatim at the owner's
  // request as a stand-in ("Scratcher" swapped for "Batakaso"). Replace it with our own words
  // before going live: it is another company's copy.
  eyebrow: 'Competitions & giveaways',
  /** The title: its lines in black, then the lines in Kòrdle's blue-to-teal gradient. The owner
      dropped "that people love to enter" (2026-12-21); "giveaways" now carries the gradient. */
  title: ['Run online', 'competitions and'] as const,
  titleHighlight: ['giveaways'] as const,
  summary:
    'Instant wins, prize draws, quizzes and high-score games — on your website, in your newsletter, on social media and in your shop. Batakaso handles the prizes, the winners and the consent, so you get sign-ups you can actually use.',
  cta: {
    // TODO(owner): review copy
    label: 'Book a meeting',
    // The shared booking link (a placeholder for now, see contact.ts).
    href: bookingHref,
  },
  /**
   * The phone's recording: Kòrdle's leaderboard. To use another one, encode it the same way
   * (silent H.264 MP4, about 540 x 960, plus a WebP still) into `src/assets/use-cases/`,
   * import it here and set `clip` to `{ src, poster, width, height }`.
   */
  clip: leaderboardClip,
  /** The flying caracara, centred above the section: the divider from Week Knallers. */
  divider,
  /**
   * The cards on the phone's left (decorative, like the Week Knallers cards): the next word's
   * countdown at its top, today's word (two guesses) at its middle, today's players lower down.
   * TODO(owner): review copy, the words (Papiamentu) and the numbers (illustrative only).
   */
  cards: {
    countdown: 'Next word in 06:42:18',
    word: {
      title: "Today's word",
      badge: 'Day 214',
      guesses: [
        { word: 'PISKA', marks: ['absent', 'present', 'correct', 'absent', 'absent'] },
        { word: 'DUSHI', marks: ['correct', 'correct', 'correct', 'correct', 'correct'] },
      ] satisfies readonly KordleGuess[],
      result: 'Solved in 2 guesses',
    },
    players: {
      label: 'Players today',
      value: '2,418',
      change: '+12% this week',
      /** The last seven days, as shares of the highest (the little bar chart). */
      days: [0.46, 0.58, 0.52, 0.7, 0.66, 0.84, 1],
    },
  },
} as const;
