import { Wordmark } from '../../brand/Wordmark';
import { bookingHref } from '../../../content/contact';
import { cx } from '../../../lib/cx';
import styles from './SiteHeader.module.css';

export interface SiteHeaderProps {
  /** The current path, for `aria-current` on its link (e.g. "/campaigns"). */
  current?: string;
  className?: string;
}

const LINKS = [
  { label: 'Campaigns', href: '/campaigns' },
  { label: 'About us', href: '/about' },
  // The booking link: BookingProvider (in SiteLayout) opens the booking popup on it.
  { label: 'Contact', href: bookingHref },
] as const;

/**
 * The shared top bar of the campaigns pages and /about: the wordmark (home) and three links. Transparent, over
 * the page; the page places it (in flow, absolute or inside a sticky stage). The home hero keeps
 * its own top bar for now.
 */
export function SiteHeader({ current, className }: SiteHeaderProps) {
  return (
    <header className={cx(styles.header, className)}>
      <Wordmark className={styles.mark} />
      <nav aria-label="Main">
        <ul className={styles.links} role="list">
          {LINKS.map((link) => (
            <li key={link.label}>
              <a className={styles.link} href={link.href} aria-current={link.href === current ? 'page' : undefined}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
