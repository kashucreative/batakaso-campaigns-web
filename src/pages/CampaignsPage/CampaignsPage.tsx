import { useEffect, useId } from 'react';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { Button } from '../../components/ui/Button';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { campaigns, campaignsPage } from '../../content/campaigns';
import { bookingHref } from '../../content/contact';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { CampaignTile } from '../../components/campaigns/CampaignTile';
import { DepthGallery } from './DepthGallery';
import { StackGallery } from './StackGallery';
import styles from './CampaignsPage.module.css';

/** The same test as `@supports (transform-style: preserve-3d)`. */
const supports3d = typeof CSS !== 'undefined' && CSS.supports('transform-style', 'preserve-3d');

/** Under this width the page is the stack of cards (StackGallery); from it on, the hall. */
/** Phones held upright. A phone on its side is too low for the stack and keeps the hall. */
const STACK_QUERY = '(max-width: 719px) and (min-height: 480px)';

/**
 * /campaigns: on phones a stack of campaign cards to swipe through (StackGallery; owner's mock-up
 * of 2026-12-26); wider, the depth gallery (scroll to travel down a hall of campaign screens).
 * Under reduced motion, or without 3D transforms, a plain grid of the same tiles instead. Print:
 * a list.
 */
export function CampaignsPage() {
  const reducedMotion = usePrefersReducedMotion();
  const titleId = useId();
  const flat = reducedMotion || !supports3d;
  const stack = useMediaQuery(STACK_QUERY);

  useEffect(() => {
    const previous = document.title;
    document.title = campaignsPage.documentTitle;
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <>
      {flat ? (
        <div className={styles.flat}>
          <SiteHeader current="/campaigns" />
          <h1 id={titleId} className={styles.title}>
            {campaignsPage.title}
            <span className={styles.dot} aria-hidden="true" />
          </h1>
          <ul className={styles.grid} role="list" aria-labelledby={titleId}>
            {campaigns.map((campaign) => (
              <li key={campaign.slug}>
                <CampaignTile campaign={campaign} variant="flat" />
                <p className={styles.summary}>{campaign.summary}</p>
              </li>
            ))}
          </ul>
          <div className={styles.end}>
            <h2 className={styles.endTitle}>{campaignsPage.end.title}</h2>
            <p className={styles.endText}>{campaignsPage.end.text}</p>
            <Button href={bookingHref} size="lg" icon={<ArrowRightIcon />}>
              Book a meeting
            </Button>
          </div>
        </div>
      ) : stack ? (
        <StackGallery campaigns={campaigns} titleId={titleId} />
      ) : (
        <DepthGallery campaigns={campaigns} titleId={titleId} />
      )}

      <div className={styles.print}>
        <p className={styles.printTitle}>{campaignsPage.title}</p>
        <ol>
          {campaigns.map((campaign) => (
            <li key={campaign.slug}>
              <strong>{campaign.title}</strong>, {campaign.client} ({campaign.category}). {campaign.summary}{' '}
              <span>batakaso.com/campaigns/{campaign.slug}</span>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
