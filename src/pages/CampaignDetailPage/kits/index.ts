import { batakasoPredictionKit } from './batakasoPrediction';
import { freshMarketKit } from './freshMarket';
import { kordleKit } from './kordle';
import { summerPickNWinKit } from './summerPickNWin';
import type { CampaignKit } from './types';
import { weekKnallersKit } from './weekKnallers';

export type { CampaignKit, ChapterMark } from './types';

/** Each campaign's kit, by its slug (campaigns.ts). */
const KITS: Readonly<Record<string, CampaignKit>> = {
  kordle: kordleKit,
  'week-knallers': weekKnallersKit,
  'summer-pick-n-win': summerPickNWinKit,
  'batakaso-prediction': batakasoPredictionKit,
  'fresh-market': freshMarketKit,
};

/**
 * The kit of the campaign `slug`. A campaign without one of its own (a new entry in campaigns.ts
 * that has no kit yet) gets Week Knallers', so its page still stands: give it a kit here.
 */
export function kitFor(slug: string): CampaignKit {
  return KITS[slug] ?? weekKnallersKit;
}
