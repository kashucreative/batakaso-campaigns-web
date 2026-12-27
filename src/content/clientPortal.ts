import { createRandom, hashString } from '../lib/random';

/*
 * The client-portal section on the home page (ClientPortal): every client of Batakaso gets a
 * login to follow their campaigns. After scratcher.io's "Agency mode" section, on a mint stage:
 * the text and a checklist centred, an example dashboard centred under them. The copy is our
 * own and all of it is draft.
 *
 * The dashboard's client and numbers are invented: a fictional "Demo Supermarket". Never put
 * a real client's name next to these numbers.
 */

/** A campaign's state, shown as a pill in its row. */
export type CampaignStatus = 'live' | 'ended' | 'draft';

/** The sidebar's line icons (drawn in ClientPortal.tsx). */
export type PortalNavIcon = 'overview' | 'campaigns' | 'products' | 'players';

/** A product (or prize) and its share of the campaign's plays, in %. */
export interface PortalProduct {
  name: string;
  share: number;
}

/** One campaign's numbers over the last 30 days. */
export interface CampaignStats {
  players: number;
  signUps: number;
  /** Average time per play, in seconds. */
  avgPlaySeconds: number;
  /** Change against the 30 days before, in %, per KPI tile. */
  deltas: { players: number; plays: number; signUps: number; avgPlayTime: number };
  /** Plays per day, oldest first (30 values); the campaign's plays are their sum. */
  playsPerDay: readonly number[];
  /** The product panel's title: what the bars stand for. */
  topLabel: string;
  topItems: readonly PortalProduct[];
}

export interface PortalCampaign {
  id: string;
  name: string;
  status: CampaignStatus;
  /** `null`: not live yet (a draft), so no numbers. */
  stats: CampaignStats | null;
}

/** The chart's span, in days. */
export const PORTAL_DAYS = 30;

/**
 * A believable 30-day curve: a level that trends up or down, busier weekends, a short ramp
 * after the launch, a little day-to-day noise (seeded, so it is the same on every load), and
 * no plays outside the campaign's days (`from` inclusive, `to` exclusive).
 */
function dailyPlays(
  seed: string,
  { level, trend, from = 0, to = PORTAL_DAYS }: { level: number; trend: number; from?: number; to?: number },
): number[] {
  const random = createRandom(hashString(seed));
  return Array.from({ length: PORTAL_DAYS }, (_, day) => {
    const noise = 0.88 + random() * 0.24;
    if (day < from || day >= to) return 0;
    const progress = (day - from) / Math.max(1, to - from - 1);
    const weekend = day % 7 === 5 || day % 7 === 6 ? 1.28 : 1;
    const ramp = Math.min(1, (day - from + 1) / 3);
    return Math.round(level * (1 + trend * progress) * weekend * ramp * noise);
  });
}

// Illustrative demo data, not real results. TODO(owner)
const campaigns: readonly PortalCampaign[] = [
  {
    id: 'guess-the-price',
    name: 'Guess the price',
    status: 'live',
    stats: {
      players: 18_420,
      signUps: 6_312,
      avgPlaySeconds: 104,
      deltas: { players: 14, plays: 22, signUps: 9, avgPlayTime: 6 },
      playsPerDay: dailyPlays('guess-the-price', { level: 1350, trend: 0.55 }),
      topLabel: 'Top products',
      topItems: [
        { name: 'Soft drinks', share: 34 },
        { name: 'Snacks', share: 27 },
        { name: 'Fresh fruit', share: 21 },
        { name: 'Coffee', share: 18 },
      ],
    },
  },
  {
    id: 'pick-a-basket',
    name: 'Pick a basket',
    status: 'ended',
    stats: {
      players: 9_860,
      signUps: 3_975,
      avgPlaySeconds: 87,
      deltas: { players: -18, plays: -24, signUps: -11, avgPlayTime: 3 },
      playsPerDay: dailyPlays('pick-a-basket', { level: 1250, trend: -0.45, to: 19 }),
      topLabel: 'Top products',
      topItems: [
        { name: 'Fresh fruit', share: 38 },
        { name: 'Bread', share: 26 },
        { name: 'Dairy', share: 22 },
        { name: 'Snacks', share: 14 },
      ],
    },
  },
  {
    id: 'spin-the-wheel',
    name: 'Spin the wheel',
    status: 'live',
    stats: {
      players: 7_240,
      signUps: 2_655,
      avgPlaySeconds: 41,
      deltas: { players: 31, plays: 38, signUps: 26, avgPlayTime: -4 },
      playsPerDay: dailyPlays('spin-the-wheel', { level: 620, trend: 0.8, from: 9 }),
      topLabel: 'Top prizes',
      topItems: [
        { name: '10% off coupon', share: 41 },
        { name: 'Free coffee', share: 29 },
        { name: 'Tote bag', share: 17 },
        { name: 'Gift card', share: 13 },
      ],
    },
  },
  { id: 'daily-word', name: 'Daily word', status: 'draft', stats: null },
];

/** The chart's top: the highest day of all campaigns, rounded up, so switching compares them fairly. */
const peak = Math.max(...campaigns.flatMap((campaign) => campaign.stats?.playsPerDay ?? [0]));
export const PORTAL_CHART_MAX = Math.ceil((peak * 1.08) / 250) * 250;

export const clientPortal = {
  id: 'client-portal',
  /** Two lines, each with its own full stop; the second is set in colour. */
  // TODO(owner): review copy
  title: ['One login.', 'Every campaign.'] as const,
  // TODO(owner): review copy
  summary:
    'Every client gets their own login. Watch players, sign-ups and results come in for each campaign, and try every game with a demo link before it goes live.',
  items: [
    // TODO(owner): review copy
    'All your campaigns in one place',
    // TODO(owner): review copy
    'Live stats and charts per game',
    // TODO(owner): review copy
    'See which products and prizes perform',
  ] as const,

  /** The example dashboard (decorative, apart from its campaign rows). */
  dashboard: {
    // TODO(owner): review copy
    label: 'Example client dashboard (illustrative demo data)',
    // Illustrative demo data, not real results. TODO(owner)
    client: 'Demo Supermarket',
    // TODO(owner): review copy
    clientInitials: 'DS',
    // TODO(owner): review copy
    portalLabel: 'Client portal',
    // TODO(owner): review copy
    nav: [
      { icon: 'overview', label: 'Overview' },
      { icon: 'campaigns', label: 'Campaigns' },
      { icon: 'products', label: 'Products' },
      { icon: 'players', label: 'Players' },
    ] satisfies readonly { icon: PortalNavIcon; label: string }[],
    // TODO(owner): review copy
    page: 'Campaigns',
    // TODO(owner): review copy
    range: 'Last 30 days',
    // TODO(owner): review copy
    kpis: { players: 'Players', plays: 'Plays', signUps: 'Sign-ups', avgPlayTime: 'Avg. play time' },
    // TODO(owner): review copy
    chart: { title: 'Plays per day', from: '30 days ago', to: 'Today', empty: 'Not live yet · demo link ready' },
    // TODO(owner): review copy
    list: { campaign: 'Campaign', plays: 'Plays', signUps: 'Sign-ups', status: 'Status', label: 'Campaigns' },
    // TODO(owner): review copy
    status: { live: 'Live', ended: 'Ended', draft: 'Draft' } satisfies Record<CampaignStatus, string>,
    // TODO(owner): review copy
    noData: 'No data yet',
    // TODO(owner): review copy
    topLabel: 'Top products',
    // TODO(owner): review copy
    chips: ['Marketing · view & edit', 'Store manager · view only', 'Demo link'] as const,
    campaigns,
    /** The campaign shown first (and again after a replay of the entrance). */
    initialCampaign: 'guess-the-price',
  },
} as const;
