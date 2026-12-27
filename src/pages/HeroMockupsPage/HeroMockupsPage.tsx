import { BatakasoShowcase } from '../../sections/BatakasoShowcase';
import { Benefits } from '../../sections/Benefits';
import { ClientPortal } from '../../sections/ClientPortal';
import { Hero } from '../../sections/Hero';
import { KordleShowcase } from '../../sections/KordleShowcase';
import { PlayCta } from '../../sections/PlayCta';
import { WeekKnallersShowcase } from '../../sections/WeekKnallersShowcase';

/**
 * The home page `/` (formerly /hero-mockups; the name is historical): the phones hero, with the
 * page structure growing underneath it: the benefits, Batakaso's own game on a spotlit stage,
 * Week Knallers as a game that is wholly the store's brand (it follows the stage directly and
 * arrives as a card over its end), Kòrdle, the daily word game, then the client portal (the login
 * every client gets, with an example dashboard), and the closing call to action, a one-tap "Pick a box" game that ends in "Book a meeting" (PlayCta), then the site footer (SiteLayout). The
 * use-case fan is part of this hero, so there is no "What we've built" section. (The Van den
 * Tweel basket section, VdtShowcase, and the earlier CaseHighlight sections are no longer
 * rendered here, nor is the loyalty section, LoyaltyShowcase (owner, 2026-12-21); their
 * components and content files are kept.)
 */
export function HeroMockupsPage() {
  return (
    <>
      <Hero variant="mockups" />
      <Benefits />
      <BatakasoShowcase />
      <WeekKnallersShowcase />
      <KordleShowcase />
      <ClientPortal />
      <PlayCta />
    </>
  );
}
