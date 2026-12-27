import { bookingHref } from './contact';

/*
 * The site footer (SiteFooter, in SiteLayout): the wordmark and a line, links to the home page's
 * sections, the booking link, four columns of links and the copyright. All copy is draft.
 * TODO(owner): review copy; add contact details, socials and legal links when they exist.
 */

export const footer = {
  tagline: 'Games that serve a goal you can measure.',
  /** Links to the home page's sections (by their anchors), in page order. */
  links: [
    { label: 'Why play', href: '/#benefits' },
    { label: 'Our work', href: '/campaigns' },
    { label: 'Client portal', href: '/#client-portal' },
    { label: 'Pick a box', href: '/#play' },
  ],
  cta: { label: 'Book a meeting', href: bookingHref },
  /**
   * The link columns under the top row (owner's list; the texts and pages are placeholders).
   * TODO(owner): final texts and links; `#` marks a page that does not exist yet.
   */
  columns: [
    {
      title: 'Popular games',
      links: [
        { label: 'Scratch cards', href: '#' },
        { label: 'Spin the wheel', href: '#' },
        { label: 'Christmas calendar', href: '#' },
        { label: 'Advent calendar', href: '#' },
        { label: 'Game pop-ups', href: '#' },
      ],
    },
    {
      title: 'Get results',
      links: [
        { label: 'Lead generation', href: '#' },
        { label: 'Increase sales', href: '#' },
        { label: 'Brand engagement', href: '#' },
        { label: 'Customer loyalty', href: '#' },
        { label: 'Data enrichment', href: '#' },
        { label: 'ROI calculator', href: '#' },
      ],
    },
    {
      title: 'Campaign ideas',
      links: [
        { label: 'Christmas', href: '#' },
        { label: 'Black Friday', href: '#' },
        { label: 'Easter', href: '#' },
        { label: 'Halloween', href: '#' },
        { label: "Valentine's Day", href: '#' },
      ],
    },
    {
      title: 'Company',
      links: [
        { label: 'Our story', href: '#' },
        { label: 'Contact us', href: bookingHref },
        { label: 'Book a demo', href: bookingHref },
        { label: 'Security FAQ', href: '#' },
        { label: 'Compare platforms', href: '#' },
      ],
    },
  ],
  /** Shown after "© {year}". */
  owner: 'Batakaso',
} as const;
