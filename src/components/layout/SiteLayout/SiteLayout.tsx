import { Suspense, type ReactNode } from 'react';
import { BookingProvider } from '../../booking';
import { SiteFooter } from '../SiteFooter';

export interface SiteLayoutProps {
  children: ReactNode;
  /** The site footer after the page (default: shown). The campaigns gallery has none (owner). */
  footer?: boolean;
}

/**
 * App shell shared by every page: the page, then the site footer (a site-wide header will live
 * here too), inside the booking popup's provider (every "Book a meeting" link opens it).
 * While a lazy page's code loads, the whole shell waits, the footer too: only a dark screen
 * shows (owner: no footer before the page; a reload deep in a page otherwise landed on it, as
 * the browser restored the scroll position on a page one screen tall).
 */
export function SiteLayout({ children, footer = true }: SiteLayoutProps) {
  return (
    <BookingProvider>
      <Suspense fallback={<div className="page-loading" aria-hidden="true" />}>
        <main>{children}</main>
        {footer && <SiteFooter />}
      </Suspense>
    </BookingProvider>
  );
}
