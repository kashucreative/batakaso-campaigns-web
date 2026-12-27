import { lazy, type ComponentType, type ReactElement } from 'react';
import { SiteLayout } from './components/layout/SiteLayout';
import { HeroMockupsPage } from './pages/HeroMockupsPage';

/**
 * The earlier home page (partners hero and "What we've built"), kept for reference at
 * /previous-home. It loads as its own chunk, so the home page does not carry it.
 */
const PreviousHomePage = lazy(() =>
  import('./pages/HomePage').then((module) => ({ default: module.HomePage })),
);

/** /campaigns, the depth gallery, and /campaigns/<slug>, a campaign's page: lazy chunks of their own. */
const CampaignsPage = lazy(() =>
  import('./pages/CampaignsPage').then((module) => ({ default: module.CampaignsPage })),
);
const CampaignDetailPage = lazy(() =>
  import('./pages/CampaignDetailPage').then((module) => ({ default: module.CampaignDetailPage })),
);
/** /about: who we are (owner's mock-up, 2026-12-26). A lazy chunk of its own. */
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })));

/** The home page: the phones hero and the sections under it (formerly /hero-mockups). */
const HOME: ComponentType = HeroMockupsPage;

/**
 * Path -> page. A deliberately tiny stand-in for a router (a real one is a new dependency, so it
 * needs owner approval); paths with a parameter are in PATTERNS below. Links are plain
 * `<a href>`s: every navigation is a full page load.
 */
const ROUTES: Readonly<Record<string, ComponentType>> = {
  '/': HOME,
  '/previous-home': PreviousHomePage,
  '/campaigns': CampaignsPage,
  '/about': AboutPage,
};

/**
 * Paths with a parameter: a pattern and the page it renders. An unknown campaign slug still
 * renders the detail page, which shows "Campaign not found".
 */
const PATTERNS: readonly { pattern: RegExp; render: (match: RegExpMatchArray) => ReactElement }[] = [
  {
    pattern: /^\/campaigns\/([^/]+)$/,
    render: (match) => <CampaignDetailPage slug={decodeSegment(match[1] ?? '')} />,
  },
];

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Pages without the site footer: the campaigns gallery ends at its door (owner, 2026-12-23). */
const NO_FOOTER: ReadonlySet<string> = new Set(['/campaigns']);

const normalise = (pathname: string) => pathname.replace(/\/+$/, '') || '/';

/** Old paths that now live elsewhere: the address bar is corrected, without a reload. */
const MOVED: Readonly<Record<string, string>> = {
  '/hero-mockups': '/',
  '/about-us': '/about',
  // The versions that were compared (2026-12-23) and are gone: the gallery's tunnel, and the
  // Week Knallers page's second and third versions (the third is the page now).
  '/campaigns/v2': '/campaigns',
  '/campaigns/week-knallers/v2': '/campaigns/week-knallers',
  '/campaigns/week-knallers/v3': '/campaigns/week-knallers',
};

/** Trailing slashes are ignored; unknown paths fall back to the home page. */
function resolvePage(pathname: string): ReactElement {
  const from = normalise(pathname);
  const path = MOVED[from] ?? from;
  if (path !== from) {
    window.history.replaceState(null, '', `${path}${window.location.search}${window.location.hash}`);
  }
  const Page = ROUTES[path];
  if (Page) return <Page />;
  for (const { pattern, render } of PATTERNS) {
    const match = path.match(pattern);
    if (match) return render(match);
  }
  return <HOME />;
}

export function App() {
  const page = resolvePage(window.location.pathname);

  return (
    <SiteLayout footer={!NO_FOOTER.has(normalise(window.location.pathname))}>
      {/* While a page's code loads, SiteLayout shows a dark screen (and no footer). */}
      {page}
    </SiteLayout>
  );
}
