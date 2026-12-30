import batakasoKnockout from '../assets/batakaso/batakaso-knockout.webp';
import batakasoLeaderboard from '../assets/batakaso/batakaso-leaderboard.webp';
import batakasoPredict from '../assets/batakaso/batakaso-predict.webp';
import batakasoPoster from '../assets/batakaso/batakaso-preview-poster.webp';
import kordleHandelskade from '../assets/campaigns/kordle-handelskade.webp';
import kordleLogo from '../assets/campaigns/kordle-logo.webp';
import freshMarketLogo from '../assets/fresh-market/logo.webp';
import freshMarketStart from '../assets/fresh-market/start-screen.webp';
import vanDenTweelLogo from '../assets/logos/van-den-tweel.webp';
import kordleColours from '../assets/use-cases/kordle-colours.webp';
import kordleGuess from '../assets/use-cases/kordle-guess.webp';
import kordleRanking from '../assets/use-cases/kordle-ranking.webp';
import summerPick from '../assets/use-cases/summer-pick-n-win-pick.webp';
import summerTickets from '../assets/use-cases/summer-pick-n-win-tickets.webp';
import summerWin from '../assets/use-cases/summer-pick-n-win-win.webp';
import wkBonus from '../assets/use-cases/week-knallers-bonus.webp';
import wkGuess from '../assets/use-cases/week-knallers-guess.webp';
import wkLeaderboard from '../assets/use-cases/week-knallers-leaderboard.webp';
import wkReceipt from '../assets/use-cases/week-knallers-receipt.webp';
import wkStart from '../assets/use-cases/week-knallers-start.webp';
import batakasoPreview from '../assets/batakaso/batakaso-preview.mp4';
import kordleLeaderboardPoster from '../assets/use-cases/kordle-leaderboard-poster.webp';
import kordleLeaderboard from '../assets/use-cases/kordle-leaderboard.mp4';
import type { ScreenClip } from '../components/ui/PhoneScreen';
import { batakasoShowcase } from './batakasoShowcase';
import { useCases, type UseCase } from './useCases';
import { weekKnallersShowcase } from './weekKnallersShowcase';

/*
 * The campaigns: the depth gallery at /campaigns (one tile per entry, in this order down the
 * corridor) and one detail page each at /campaigns/<slug>. The data drives both pages: to add a
 * campaign, add an entry here (its recording in src/assets/use-cases/, like the others).
 *
 * All copy that is not taken from the other content files is a DRAFT: TODO(owner): review copy.
 * Every result figure is a PLACEHOLDER: TODO(owner): must be real before launch.
 */

/** The tile's look: a two-stop gradient, an accent (the organic shapes, the glow) and the ink. */
export interface CampaignColours {
  from: string;
  to: string;
  accent: string;
  /** Text on the gradient: light (white) on dark gradients, dark (near black) on light ones. */
  ink: 'light' | 'dark';
}

/** One item of media in "Gameplay & implementation". */
export interface CampaignMedia {
  clip: ScreenClip;
  /** A short caption under the screen. */
  caption: string;
}

export interface CampaignStep {
  title: string;
  text: string;
}

export interface CampaignMetric {
  /** The big number, as shown (e.g. "12,400"). */
  value: string;
  label: string;
}

export interface Campaign {
  /** The path segment of the detail page: /campaigns/<slug>. */
  slug: string;
  title: string;
  client: string;
  /** Short kind of game, in the tile's name and in the eyebrow. */
  category: string;
  colours: CampaignColours;
  /** A picture as the tile's background, in place of its gradient and shapes (optional). */
  tileImage?: string;
  /** The game's own logo on the tile, in place of the written title (optional). */
  tileLogo?: { src: string; width: number; height: number };
  /** The client's logo on the tile, over the title, in place of the client's name written out (optional). */
  tileClientLogo?: { src: string; width: number; height: number };
  /** The recording in the tile's phone and the detail page's hero. Portrait is a phone; landscape a screen. */
  clip: ScreenClip;
  /** One line, on the tile's caption and under the detail page's title. */
  summary: string;
  /**
   * The summary for the page's banner. Either split up for a quick read: a short hook, an
   * optional sentence and a few short points (each must fit one line). Or, for a banner that
   * shows the facts under its title (the kit's `factIcons`), one sentence of two lines at most
   * (`phrase`). Or a headline: the campaign's name stands small over it, then a short text and
   * a closing line (`note`). The hook can end in a closing line too (`note`, in the campaign's
   * accent), and can do without points. Or the game's steps in a row, each under its picture (the kit's
   * `stepIcons`, in the same order; a line break in a step is kept: two lines at most), then
   * one sentence (`steps`). Without it the banner shows
   * `summary`.
   */
  intro?:
    | { hook: string; text?: string; points: readonly string[]; note?: string }
    | { steps: readonly string[]; text: string }
    | { phrase: string }
    | { headline: string; text: string; note?: string };
  facts: {
    client: string;
    gameType: string;
    channel: string;
    /** TODO(owner): the real start dates. */
    liveSince: string;
  };
  /** 01. Opportunity: why we saw an opportunity for this client. */
  opportunity: readonly string[];
  /** 02. Context & concept: the client's marketing needs and the solution we proposed. */
  context: {
    needs: readonly string[];
    concept: string;
  };
  /** 03. Gameplay & implementation: how the game works, with its recordings. */
  gameplay: {
    intro: string;
    steps: readonly CampaignStep[];
    media: readonly CampaignMedia[];
    /**
     * Optional: a summary of what was built (in order) and what it brings. (Not shown on the
     * page at present.)
     */
    built?: readonly CampaignStep[];
    benefits?: readonly string[];
    /**
     * Stills from the game (540 x 960 frames of the recording; as wide as the recording for a
     * landscape one), in the order you meet them. The page's Gameplay chapter shows three of
     * them, chosen by caption in the campaign's kit (src/pages/CampaignDetailPage/kits/).
     */
    stills?: readonly { src: string; caption: string }[];
  };
  /** 04. Results. TODO(owner): every figure must be real before launch. */
  results: {
    intro: string;
    /** The chapter's copy on the campaign's page: what the client follows in its client portal. */
    portal?: string;
    metrics: readonly CampaignMetric[];
    /** The note under the figures, instead of the page's own (that they are illustrative). */
    note?: string;
    /** Optional client quote. TODO(owner): a real quote, with permission. */
    quote?: { text: string; author: string };
  };
}

function useCase(slug: string): UseCase {
  const entry = useCases.find((item) => item.slug === slug);
  if (!entry) throw new Error(`campaigns: no use case "${slug}"`);
  return entry;
}

const kordle = useCase('kordle');
const weekKnallers = useCase('week-knallers');
const summer = useCase('summer-pick-n-win');

const kordleLeaderboardClip: ScreenClip = {
  src: kordleLeaderboard,
  poster: kordleLeaderboardPoster,
  width: 540,
  height: 960,
};

const batakasoClip: ScreenClip = {
  src: batakasoPreview,
  poster: batakasoPoster,
  width: batakasoShowcase.screen.width,
  height: batakasoShowcase.screen.height,
};

/**
 * 24 Days of Christmas has no recording yet: its start screen as a still, put together from the
 * campaign's own artwork (the background, the two logos, the shopper). TODO(owner): a recording
 * of the game, to play here and under "Watch gameplay".
 */
const freshMarketClip: ScreenClip = { src: '', poster: freshMarketStart, width: 720, height: 1280 };

/** Shown with every set of results until the figures are real. */
export const PLACEHOLDER_NOTE = 'Figures to be replaced with the real results.';

export const campaigns: readonly Campaign[] = [
  {
    slug: 'kordle',
    title: kordle.title,
    client: kordle.client,
    category: 'Daily word game',
    colours: { from: '#1a73e8', to: '#0fb5ae', accent: '#7fe7ff', ink: 'light' },
    // The owner's illustration of the Handelskade in Punda (2026-12-23), on the gallery's screen.
    tileImage: kordleHandelskade,
    // The game's logo on the screen, not its name written out (owner, 2026-12-24).
    tileLogo: { src: kordleLogo, width: 919, height: 338 },
    clip: kordle.clip,
    // TODO(owner): review copy (from here to the end of this entry).
    summary: 'The daily word game in Papiamentu: one word a day, six guesses, a whole island playing along.',
    // The banner's three points as one sentence (owner, 2026-12-24). TODO(owner): review the wording.
    intro: {
      phrase: 'One five-letter word a day: share your result without spoiling it, keep your streak and climb the leaderboard.',
    },
    facts: { client: kordle.client, gameType: 'Daily word game', channel: 'Web app, shared on social', liveSince: 'To be confirmed' },
    // From the owner's mock-up of the chapter (2026-12-24).
    opportunity: [
      'Word games had become a daily habit worldwide. We saw an opportunity to create a game in Papiamentu, giving the island its own daily word challenge.',
      'A shared daily ritual creates a natural opportunity for brands to connect with players.',
    ],
    context: {
      needs: [
        'A reason to come back every day, not once per campaign',
        'Something people share without being asked',
        'Room for partners and prizes without spoiling the game',
      ],
      concept:
        'Kòrdle: one five-letter word a day, six guesses, the letters scored green, yellow or grey. Results are shared as a grid of colours, so no one spoils the word, and a leaderboard rewards the players who keep their streak.',
    },
    gameplay: {
      intro: 'Built as a fast web app: no download, no account needed to play, a sign-up to save your streak.',
      steps: [
        { title: 'Guess the word', text: 'Six tries to find today’s five-letter word in Papiamentu.' },
        { title: 'Read the colours', text: 'Green is right, yellow is in the word, grey is out. Every guess narrows it down.' },
        { title: 'Share and climb', text: 'Share your grid, keep your streak and climb the leaderboard.' },
      ],
      media: [
        { clip: kordle.clip, caption: 'A day’s puzzle, guess by guess' },
        { clip: kordleLeaderboardClip, caption: 'The leaderboard' },
      ],
      // Frames from the recordings (kordle.mp4 at 3 and 6 s, kordle-leaderboard.mp4 at 1 s, ffmpeg).
      // TODO(owner): review the captions.
      stills: [
        { src: kordleGuess, caption: 'Guess the word' },
        { src: kordleColours, caption: 'Read the colours' },
        { src: kordleRanking, caption: 'Leaderboard' },
      ],
    },
    results: {
      intro: 'Kòrdle is played every day. The figures below are placeholders until the real ones are in.',
      // TODO(owner): review copy (a draft, after the Week Knallers page's).
      portal: 'The Kòrdle team can follow daily players, streaks and shares in real time through its own client portal.',
      metrics: [
        { value: '2,400', label: 'Players a day' },
        { value: '61%', label: 'Come back the next day' },
        { value: '4.2 min', label: 'Average time per visit' },
      ],
      quote: { text: 'Placeholder: a short quote from the Kòrdle team about the game.', author: 'The Kòrdle team' /* TODO(owner): the real name and role */ },
    },
  },
  {
    slug: 'week-knallers',
    title: weekKnallers.title,
    client: weekKnallers.client,
    category: 'Pricing game',
    // Dark purple, as the campaign's own page (owner, 2026-12-23); its yellow stays on the page
    // itself (`--pill` in the theme).
    colours: { from: '#4b1f74', to: '#1e0f31', accent: '#9a5fe0', ink: 'light' },
    // Van den Tweel's logo on the screen (owner, 2026-12-24): the white one of the partners' row.
    tileClientLogo: { src: vanDenTweelLogo, width: 205, height: 176 },
    clip: weekKnallers.clip,
    summary: weekKnallersShowcase.subtitle,
    // The banner's copy (owner, 2026-12-23).
    intro: {
      hook: 'How much for a kilo of kiwis?',
      text: 'We turned Van den Tweel’s weekly specials into a price-guessing game.',
      points: [
        'Guess the prices of real supermarket products.',
        'Earn points and compete for prizes.',
        'Play directly on the supermarket’s website.',
      ],
    },
    facts: { client: weekKnallers.client, gameType: 'Price-guessing game', channel: 'The store’s website', liveSince: 'To be confirmed' },
    // The owner's copy (2026-12-23).
    opportunity: [
      'Every week, Van den Tweel showcases its latest specials through its promotional flyer. We saw an opportunity to complement this existing marketing channel with an interactive experience.',
      'By turning weekly specials into a game, shoppers can discover products in a playful way while engaging more deeply with the supermarket’s promotions.',
    ],
    // The owner's copy (2026-12-23).
    context: {
      needs: ['More attention for weekly specials', 'More visits to the store’s website', 'Newsletter sign-ups'],
      concept:
        'Turn the weekly specials into a price-guessing game. Shoppers use a slider to estimate prices, earn points and compete for weekly prizes — all on Van den Tweel’s own website.',
    },
    // TODO(owner): review copy (from here to the end of this entry).
    gameplay: {
      // The owner's copy (2026-12-23).
      intro: 'Real products. A new round every week. Players guess prices, collect points and compete for prizes.',
      steps: [
        { title: 'See the special', text: 'A product from this week’s flyer, with its photo and name.' },
        { title: 'Guess the price', text: 'Slide to your guess. The closer you are, the more points you score.' },
        { title: 'Climb for prizes', text: 'The top of the weekly leaderboard wins; a new round starts every week.' },
      ],
      media: [{ clip: weekKnallers.clip, caption: 'A round of Week Knallers' }],
      // TODO(owner): review copy (draft, from what the game does).
      built: [
        { title: 'The week’s specials', text: 'Every round is filled from that week’s flyer: the product, its photo, its real price.' },
        { title: 'The price game', text: 'A slider to guess, points for every close guess, the answer right after.' },
        { title: 'Points and a leaderboard', text: 'Scores add up through the week; the top of the board wins the week’s prizes.' },
        { title: 'Sign-ups and prizes', text: 'Players register to save their score and claim prizes, with a newsletter opt-in.' },
        { title: 'On the store’s own website', text: 'On Van den Tweel’s domain, in its purple and orange, a new round every week.' },
      ],
      // Frames from the recording (week-knallers.mp4 at 0.5, 8.6, 18.6, 26.6 and 28.6 s, ffmpeg).
      // TODO(owner): review the captions.
      stills: [
        { src: wkStart, caption: 'Start' },
        { src: wkGuess, caption: 'Guess the price' },
        { src: wkBonus, caption: 'Bonus round' },
        { src: wkReceipt, caption: 'Your receipt' },
        { src: wkLeaderboard, caption: 'Leaderboard' },
      ],
      benefits: [
        'Every special seen, not skimmed',
        'Shoppers come back every week',
        'First-party data and newsletter sign-ups',
        'Every result live in the client portal',
      ],
    },
    results: {
      intro: 'The store follows every round live in its client portal. The figures below are placeholders.',
      // The owner's copy (their mockup, 2026-12-23).
      portal: 'Van den Tweel can follow participation, engagement and returning players in real time through its own client portal.',
      metrics: [
        { value: '8,900', label: 'Players' },
        { value: '3.4', label: 'Rounds per player' },
        { value: '27%', label: 'Newsletter opt-in rate' },
      ],
    },
  },
  {
    slug: 'summer-pick-n-win',
    title: summer.title,
    client: summer.client,
    category: 'Instant win',
    colours: { from: '#ffd23f', to: '#2bc48a', accent: '#ff7a3d', ink: 'dark' },
    clip: summer.clip,
    // TODO(owner): review copy (from here to the end of this entry).
    summary: 'A summer instant-win game: pick a basket, see what is inside, win straight away.',
    // The banner's copy, as in the owner's mock-up (2026-12-26).
    intro: {
      steps: ['Scan your\nreceipt', 'Pick a\nbasket', 'Win\nprizes'],
      text: 'An instant-win campaign for Van den Tweel, connecting in-store shopping with online play.',
    },
    facts: { client: summer.client, gameType: 'Instant win', channel: 'In store and online', liveSince: 'To be confirmed' },
    // As in the owner's mock-up (2026-12-26).
    opportunity: [
      'Summer is a time for going out, getting together and making memories. We saw an opportunity for Van den Tweel to be part of those moments.',
      'An instant-win game could connect everyday shopping with a little summer excitement.',
    ],
    context: {
      needs: ['Fresh energy for the summer season', 'A reason to visit the store again', 'Prizes that bring people back to the shelves'],
      concept:
        'Summer Pick’n Win: a tropical instant-win game. Pick one of the baskets and see straight away what you have won. Prizes are redeemed in store, so every win is a new visit.',
    },
    gameplay: {
      intro: 'One tap to play, a result in seconds, made for phones and for the screen at the checkout.',
      steps: [
        { title: 'Pick a basket', text: 'Choose one of the summer baskets.' },
        { title: 'See what is inside', text: 'The basket opens and shows your prize straight away.' },
        { title: 'Claim it in store', text: 'Show your win at the checkout to collect your prize.' },
      ],
      media: [{ clip: summer.clip, caption: 'Pick a basket, win instantly' }],
      // Frames from the recording (summer-pick-n-win.mp4 at 13, 21 and 25 s, ffmpeg).
      // TODO(owner): review the captions.
      stills: [
        { src: summerPick, caption: 'Pick a basket' },
        { src: summerWin, caption: 'Instant win' },
        { src: summerTickets, caption: 'Your tickets' },
      ],
    },
    results: {
      intro: 'The figures below are placeholders until the real ones are in.',
      // TODO(owner): review copy (a draft, after the Week Knallers page's).
      portal: 'Van den Tweel can follow players, prizes and returning shoppers in real time through its own client portal.',
      metrics: [
        { value: '5,200', label: 'Players' },
        { value: '1,900', label: 'Prizes claimed in store' },
        { value: '34%', label: 'Played more than once' },
      ],
    },
  },
  {
    slug: 'batakaso-prediction',
    title: 'Batakaso Prediction',
    client: 'Batakaso',
    category: 'Prediction game',
    colours: { from: '#5df9c0', to: '#0b6e4b', accent: '#ffffff', ink: 'dark' },
    clip: batakasoClip,
    summary: batakasoShowcase.summary,
    // The owner's (the hero's mock-up, 2026-12-25), word for word.
    intro: {
      headline: 'Predict the score',
      text: 'Our free World Cup game let football fans submit their predictions before each match and compete for prizes.',
      note: 'A Batakaso original \u00b7 Web app',
    },
    facts: { client: 'Batakaso (our own game)', gameType: 'Prediction game', channel: 'Web app', liveSince: 'To be confirmed' },
    // TODO(owner): review copy (from here to the end of this entry).
    opportunity: [
      'A World Cup is a month of matches that everyone talks about. We wanted to show what a prediction game can do for a brand, so we built and ran one ourselves.',
    ],
    context: {
      needs: ['Engagement that lasts the whole tournament', 'A reason to return before every match', 'A showcase of our own platform'],
      concept: `${batakasoShowcase.subtitle} Fans predict the score of every match for free, earn points for every accurate prediction and climb the rankings for prizes.`,
    },
    gameplay: {
      intro: 'Every match is a new chance: the game follows the tournament’s own schedule.',
      steps: batakasoShowcase.qualities.map((quality) => ({ title: quality.title, text: quality.text })),
      media: [{ clip: batakasoClip, caption: 'Predictions and the leaderboard' }],
      // The three screens of the game to try (the owner's mock-ups, 2026-12-26), each as wide as
      // the recording (1280 x 797). The match cards are a frame of the recording
      // (batakaso-preview.mp4 at 3 s, ffmpeg). The recording shows only the pool, so the
      // leaderboard and the knockout stage are drawn after the mock-ups, with made-up players.
      // TODO(owner): replace the two drawn ones with the game's real screens when there are any.
      stills: [
        { src: batakasoPredict, caption: 'Predict the score' },
        { src: batakasoLeaderboard, caption: 'The leaderboard' },
        { src: batakasoKnockout, caption: 'The knockout stage' },
      ],
    },
    results: {
      intro: 'The figures below are placeholders until the real ones are in.',
      // TODO(owner): review copy (a draft, after the Week Knallers page's).
      portal: 'We follow players, predictions and returning fans in real time through the same client portal our clients use.',
      metrics: [
        { value: '3,100', label: 'Players' },
        { value: '48', label: 'Predictions per player' },
        { value: '72%', label: 'Played to the final' },
      ],
    },
  },
  {
    // Fresh Market's Christmas campaign (owner, 2026-12-30). Its copy is the owner's case study
    // (Fresh_Market_Case_Study.pdf), word for word, unless a line says otherwise.
    slug: 'fresh-market',
    title: '24 Days of Christmas',
    client: 'Fresh Market',
    category: 'Advent calendar',
    // The campaign's green, with its gold.
    colours: { from: '#0f7a4c', to: '#04301f', accent: '#f6c544', ink: 'light' },
    // The campaign's own logo on the screen.
    tileLogo: { src: freshMarketLogo, width: 900, height: 571 },
    clip: freshMarketClip,
    summary: 'We turned Fresh Market’s Christmas promotion into an interactive advent calendar that rewards everyday shopping.',
    intro: {
      hook: '24 days. 24 surprises.',
      text: 'We turned Fresh Market’s Christmas promotion into an interactive advent calendar that rewards everyday shopping.',
      points: [],
      note: 'Discover. Shop. Enter. Win.',
    },
    facts: { client: 'Fresh Market', gameType: 'Advent calendar', channel: 'Website & app', liveSince: 'To be confirmed' },
    opportunity: [
      'Christmas is one of the busiest retail periods of the year. We saw an opportunity to turn Fresh Market’s seasonal promotion into an experience customers could return to every day.',
      'By connecting digital rewards with in-store shopping, the campaign was designed to encourage repeat visits and strengthen customer loyalty.',
    ],
    context: {
      needs: ['More reasons to visit the store', 'Stronger customer loyalty', 'More visibility for retail partners'],
      concept:
        'Turn the Christmas countdown into a daily reward experience. A new prize or exclusive offer is revealed every day, building anticipation towards a spectacular grand prize.',
    },
    gameplay: {
      intro:
        'Every midnight, a new gift unlocks. Shoppers who spend XCG 50 or more receive a raffle entry through the app. Every entry also counts towards the XCG 2,000 TUI grand prize.',
      // The four steps' names are the case study's; their lines are a draft (not shown on the
      // page at present). TODO(owner): review copy.
      steps: [
        { title: 'Discover', text: 'A new gift unlocks every midnight.' },
        { title: 'Shop', text: 'Spend XCG 50 or more in store.' },
        { title: 'Enter', text: 'Receive a raffle entry through the app.' },
        { title: 'Win', text: 'The day’s prize, and a chance at the grand prize.' },
      ],
      media: [],
    },
    results: {
      intro: 'One campaign connecting digital engagement, in-store purchases, loyalty rewards and partner promotions throughout the Christmas season.',
      // The campaign's own figures, not measurements (the case study says so, and names its
      // source, "campaign briefing v3.0", which is left out here as in the owner's mock-up).
      metrics: [
        { value: '24', label: 'Daily activations' },
        { value: '50', label: 'XCG entry threshold' },
        { value: '2,000', label: 'XCG grand prize' },
      ],
      note: 'Campaign figures, not measured performance statistics.',
    },
  },
];

if (new Set(campaigns.map((campaign) => campaign.slug)).size !== campaigns.length) {
  throw new Error('campaigns: slugs must be unique');
}

export function findCampaign(slug: string): Campaign | undefined {
  return campaigns.find((campaign) => campaign.slug === slug);
}

/** The campaign after `slug`, wrapping round to the first. */
export function nextCampaign(slug: string): Campaign {
  const index = campaigns.findIndex((campaign) => campaign.slug === slug);
  const next = campaigns[(index + 1) % campaigns.length] ?? campaigns[0];
  if (!next) throw new Error('campaigns: the list is empty');
  return next;
}

/** The page copy of /campaigns. TODO(owner): review copy. */
export const campaignsPage = {
  title: 'Campaigns',
  documentTitle: 'Campaigns · Batakaso',
  hint: 'Scroll to explore',
  /** On phones (the stack of cards): the hint under the stack, and the open card's button. */
  swipeHint: 'Swipe to explore',
  view: 'View campaign',
  end: { title: 'Your game next?', text: 'Tell us about your campaign. We turn it into a game people want to play.' },
  notFound: { title: 'Campaign not found', text: 'This campaign does not exist (or not any more).', back: 'All campaigns' },
} as const;
