import { useEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react';
import { campaignColourVars } from '../../components/campaigns/CampaignTile';
import { rememberEntry } from '../../components/campaigns/EnterVeil';
import { firstScreenColours } from '../../components/campaigns/themes';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { Button } from '../../components/ui/Button';
import { PhoneScreen } from '../../components/ui/PhoneScreen';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { campaignsPage, type Campaign } from '../../content/campaigns';
import { bookingHref } from '../../content/contact';
import { cx } from '../../lib/cx';
import type { CSSVariables } from '../../lib/cssVars';
import styles from './StackGallery.module.css';

export interface StackGalleryProps {
  campaigns: readonly Campaign[];
  /** The id for the page's `h1`. */
  titleId: string;
}

/** A plain click: the primary button, without a key that opens the link elsewhere. */
const plain = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** The campaign's name as its card shows it: the game's own logo, or its title written out. */
function Lockup({ campaign, className }: { campaign: Campaign; className?: string }) {
  return (
    <span className={cx(styles.lockup, className)}>
      {campaign.tileClientLogo && (
        <img
          className={styles.clientLogo}
          src={campaign.tileClientLogo.src}
          alt=""
          width={campaign.tileClientLogo.width}
          height={campaign.tileClientLogo.height}
          decoding="async"
        />
      )}
      {campaign.tileLogo ? (
        <img
          className={styles.logo}
          src={campaign.tileLogo.src}
          alt=""
          width={campaign.tileLogo.width}
          height={campaign.tileLogo.height}
          decoding="async"
        />
      ) : (
        <span className={styles.name}>{campaign.title}</span>
      )}
    </span>
  );
}

/**
 * /campaigns on phones (under 720 px; owner's mock-up of 2026-12-26): the campaigns as a stack
 * of cards you swipe through. One card is open in the middle of the screen (its name, the kind
 * of game, the game's recording in a phone and "View campaign"); the next ones lie under it as
 * short banners, the one before peeks out above it, and the whole stack leans back a little.
 * After the last campaign comes one more card: "Your game next?" with the booking button.
 *
 * How it scrolls: the page is one scroller as tall as the screen, with one snap point per card
 * (`.stop`, a swipe moves one card), and the stage stays in view (sticky). On scroll, each card
 * gets its distance from the open place as `--d` (0 open, 1 the next, -1 the one before), and
 * the stylesheet does the rest from that number: where the card is, how large, how much of it
 * shows, and which of its two faces (the banner or the open card). Only transforms, clipping
 * and opacity change, and no layout is read in the loop.
 *
 * A tap on a card that is not open brings it to the middle; a tap on the open one goes to its
 * page (with the page's own background as the first paint, as from the hall: `rememberEntry`).
 * Keyboard focus on a card brings it to the middle too. The rail on the right shows where you
 * are. Reduced motion never gets here: CampaignsPage shows its flat grid instead.
 */
export function StackGallery({ campaigns, titleId }: StackGalleryProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [moved, setMoved] = useState(false);
  const count = campaigns.length;
  /** The campaigns and the closing card. */
  const total = count + 1;

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const step = scroller.clientHeight || 1;
      const position = Math.max(0, Math.min(total - 1, scroller.scrollTop / step));
      cardRefs.current.forEach((card, index) => card?.style.setProperty('--d', (index - position).toFixed(4)));
      setActive(Math.round(position));
      if (position > 0.08) setMoved(true);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [total]);

  const goTo = (index: number) => {
    const scroller = scrollerRef.current;
    if (scroller) scroller.scrollTo({ top: index * scroller.clientHeight, behavior: 'smooth' });
  };

  /** Keyboard focus (not a tap) on something in a card: that card comes to the middle. */
  const onCardFocus = (event: FocusEvent<HTMLElement>, index: number) => {
    let keyboard = true;
    try {
      keyboard = event.target.matches(':focus-visible');
    } catch {
      /* keep true */
    }
    if (keyboard && index !== active) goTo(index);
  };

  const { end } = campaignsPage;

  return (
    <div ref={scrollerRef} className={styles.scroller}>
      <div className={styles.stage}>
        <SiteHeader current="/campaigns" className={styles.header} />
        <h1 id={titleId} className={styles.title}>
          {campaignsPage.title}
          <span className={styles.dot} aria-hidden="true" />
        </h1>

        <div className={styles.viewport}>
          <ul className={styles.deck} role="list" aria-labelledby={titleId}>
            {campaigns.map((campaign, index) => {
              const landscape = campaign.clip.width > campaign.clip.height;
              const name =
                campaign.client === campaign.title ? campaign.title : `${campaign.title}, ${campaign.client}`;
              return (
                <li
                  key={campaign.slug}
                  ref={(element) => {
                    cardRefs.current[index] = element;
                  }}
                  className={styles.card}
                  style={{ '--d': index, '--n': index, zIndex: index + 1, ...campaignColourVars(campaign) } as CSSVariables}
                >
                  <span className={styles.glow} aria-hidden="true" />
                  <a
                    className={styles.face}
                    href={`/campaigns/${campaign.slug}`}
                    aria-label={`${name}: ${campaign.category}. ${campaignsPage.view}`}
                    onFocus={(event) => onCardFocus(event, index)}
                    onClick={(event) => {
                      if (!plain(event)) return;
                      if (index !== active) {
                        event.preventDefault();
                        goTo(index);
                        return;
                      }
                      rememberEntry(event.currentTarget.href, firstScreenColours(campaign.slug));
                    }}
                  >
                    {campaign.tileImage ? (
                      <img className={styles.backdrop} src={campaign.tileImage} alt="" decoding="async" />
                    ) : (
                      <span className={styles.shapes} />
                    )}

                    {/* Closed: a banner. */}
                    <span className={styles.strip}>
                      <span className={styles.stripCopy}>
                        <Lockup campaign={campaign} />
                        <span className={styles.stripKind}>{campaign.category}</span>
                      </span>
                      <span className={cx(styles.stripShot, landscape && styles.stripShotWide)}>
                        <img src={campaign.clip.poster} alt="" decoding="async" />
                      </span>
                    </span>

                    {/* Open: the whole card. */}
                    <span className={cx(styles.open, landscape && styles.openWide)}>
                      <Lockup campaign={campaign} />
                      <span className={styles.kind}>{campaign.category}</span>
                      <span className={styles.device}>
                        <PhoneScreen clip={campaign.clip} hold={index !== active} className={styles.phone} />
                      </span>
                      <span className={styles.cta}>
                        {campaignsPage.view}
                        <ArrowRightIcon />
                      </span>
                    </span>
                    <span className={styles.edge} />
                  </a>
                </li>
              );
            })}

            {/* The closing card: the gallery's end ("Your game next?"). */}
            <li
              ref={(element) => {
                cardRefs.current[count] = element;
              }}
              className={cx(styles.card, styles.last)}
              style={{ '--d': count, '--n': count, zIndex: count + 1 } as CSSVariables}
            >
              <span className={styles.glow} aria-hidden="true" />
              <div
                className={styles.face}
                onFocus={(event) => onCardFocus(event, count)}
                onClick={() => {
                  if (active !== count) goTo(count);
                }}
              >
                <span className={styles.strip} aria-hidden="true">
                  <span className={styles.stripCopy}>
                    <span className={styles.name}>{end.title}</span>
                  </span>
                  <ArrowRightIcon className={styles.lastArrow} />
                </span>
                <div className={cx(styles.open, styles.lastOpen)}>
                  <h2 className={styles.lastTitle}>{end.title}</h2>
                  <p className={styles.lastText}>{end.text}</p>
                  <Button href={bookingHref} size="lg" icon={<ArrowRightIcon />}>
                    Book a meeting
                  </Button>
                </div>
                <span className={styles.edge} />
              </div>
            </li>
          </ul>
        </div>

        {/* Where you are: the campaign's number and a dot for each. */}
        <div className={styles.rail} aria-hidden="true" data-end={active >= count || undefined}>
          <span className={styles.count}>
            {Math.min(active, count - 1) + 1} / {count}
          </span>
          <span className={styles.dots}>
            {campaigns.map((campaign, index) => (
              <span key={campaign.slug} className={styles.pip} data-on={index === active || undefined} />
            ))}
          </span>
        </div>

        <p className={styles.hint} data-gone={moved || undefined} aria-hidden="true">
          <svg viewBox="0 0 20 20" width="1em" height="1em" fill="none" focusable="false">
            <path d="M4 10l6-6 6 6M4 16l6-6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {campaignsPage.swipeHint}
        </p>
      </div>

      {/* One snap point per card; the first lies under the stage. */}
      <div className={styles.stops} aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <div key={index} className={styles.stop} />
        ))}
      </div>
    </div>
  );
}
