import type { ScreenClip } from '../components/ui/PhoneScreen';
import { useCases, type UseCase } from './useCases';

/*
 * TODO(owner): every case highlight below is a PLACEHOLDER. Titles are working titles;
 * summaries and facts end in "(placeholder)" so nobody takes them for real claims.
 * Replace them with the real story of each project.
 */

export interface CaseFact {
  label: string;
  value: string;
}

export type CaseMedia =
  /** Phones playing the recordings of these use cases, each captioned with its title. */
  | { kind: 'phones'; useCases: readonly UseCase[] }
  /**
   * A wide (landscape) screen. Without a `clip` it shows `placeholder`; add a landscape
   * recording (silent H.264 MP4 + WebP still, as for the phones) to play it instead.
   */
  | { kind: 'landscape'; clip?: ScreenClip; placeholder: string };

export interface CaseHighlight {
  /** The section's anchor id (e.g. #kordle). Links to it from another page do not scroll there yet: the page loads lazily. */
  id: string;
  /**
   * The client's entry in `partners.ts` (its `name`), for the logo in the eyebrow.
   * Without it the eyebrow shows the Batakaso wordmark.
   */
  partner?: string;
  /** Eyebrow label: who the work is for. */
  eyebrow: string;
  title: string;
  summary: string;
  /** Two or three short facts (Format, Goal, Channel, ...). */
  facts: readonly CaseFact[];
  media: CaseMedia;
}

function findUseCase(slug: string): UseCase {
  const found = useCases.find((entry) => entry.slug === slug);
  if (!found) throw new Error(`caseHighlights: no use case "${slug}" in useCases.ts`);
  return found;
}

/**
 * The client highlights, in display order. Not rendered on the home page now (Kòrdle has its
 * own section, KordleShowcase); kept, with the CaseHighlight component, for later use.
 */
export const caseHighlights: readonly CaseHighlight[] = [
  {
    id: 'kordle',
    partner: 'Kordle',
    eyebrow: 'Kòrdle',
    title: 'A daily word game in Papiamentu',
    summary:
      'The story of Kòrdle: where the idea came from, how the daily puzzle works and who plays it. (placeholder)',
    facts: [
      { label: 'Format', value: 'Daily word game (placeholder)' },
      { label: 'Goal', value: 'To be confirmed (placeholder)' },
      { label: 'Channel', value: 'To be confirmed (placeholder)' },
    ],
    media: { kind: 'phones', useCases: [findUseCase('kordle')] },
  },
];
