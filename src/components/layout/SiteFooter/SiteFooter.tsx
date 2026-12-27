import { footer } from '../../../content/footer';
import { Wordmark } from '../../brand/Wordmark';
import { ArrowRightIcon } from '../../ui/icons/ArrowRightIcon';
import { Container } from '../Container';
import styles from './SiteFooter.module.css';

/**
 * The site footer, on every page (SiteLayout): on the page's dark, the wordmark and a short line
 * on the left, the section links and the booking link on the right; under a thin rule, four
 * columns of links (titled lists); under another, the copyright. Stacked on small screens.
 * Copy in `src/content/footer.ts`.
 */
export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <Container>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Wordmark />
            <p className={styles.tagline}>{footer.tagline}</p>
          </div>

          <nav className={styles.nav} aria-label="Footer">
            <ul role="list" className={styles.links}>
              {footer.links.map((link) => (
                <li key={link.href}>
                  <a className={styles.link} href={link.href}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <a className={styles.cta} href={footer.cta.href}>
              {footer.cta.label}
              <ArrowRightIcon />
            </a>
          </nav>
        </div>

        <div className={styles.columns}>
          {footer.columns.map((column) => (
            <nav key={column.title} className={styles.column} aria-label={column.title}>
              <h2 className={styles.columnTitle}>{column.title}</h2>
              <ul role="list" className={styles.columnLinks}>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a className={styles.link} href={link.href}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <p className={styles.legal}>
          © {year} {footer.owner}
        </p>
      </Container>
    </footer>
  );
}
