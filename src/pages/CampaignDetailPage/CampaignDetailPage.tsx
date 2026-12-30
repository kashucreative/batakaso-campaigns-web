import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import receiptPrinter from '../../assets/vdt/receipt-printer.webp';
import { CampaignTile, campaignColourVars } from '../../components/campaigns/CampaignTile';
import { EnterVeil } from '../../components/campaigns/EnterVeil';
import { firstScreen, themeFor } from '../../components/campaigns/themes';
import { Container } from '../../components/layout/Container';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { Button } from '../../components/ui/Button';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { PhoneScreen, type ScreenClip } from '../../components/ui/PhoneScreen';
import { ScreenFrame } from '../../components/ui/ScreenFrame';
import { campaigns, campaignsPage, findCampaign, type Campaign } from '../../content/campaigns';
import { bookingHref } from '../../content/contact';
import { useRevealOnce } from '../../hooks/useRevealOnce';
import { cx } from '../../lib/cx';
import { GameplayDemo } from './GameplayDemo';
import { kitFor, type CampaignKit, type ChapterMark } from './kits';
import styles from './CampaignDetailPage.module.css';

export interface CampaignDetailPageProps {
  slug: string;
}

/** The five chapters, in order: their anchors and headings (owner, 2026-12-23). */
const CHAPTERS = [
  { id: 'opportunity', title: 'Opportunity' },
  { id: 'idea', title: 'The Idea' },
  { id: 'gameplay', title: 'Gameplay' },
  { id: 'results', title: 'Results' },
  { id: 'more-cases', title: 'More cases' },
] as const;

const chapterNumber = (index: number) => String(index + 1).padStart(2, '0');

/** Bulbs on the light ring (an even number, so they can chase). */
const RING_BULBS = 28;

/**
 * The light ring behind the screen, like the one round the logo on the Week Knallers game's start
 * screen: a thick band (gold there; `--ring-1` to `--ring-4` in the campaign's theme) with a row
 * of bulbs on it. Drawn here (SVG): the band, the bulbs off, then the
 * even and the odd ones lit, which the CSS switches on round the ring (clockwise from the top,
 * a growing mask) and then chases.
 */
function LightRing({ className, bulbs = true }: { className?: string; bulbs?: boolean }) {
  const id = useId();
  const gold = `${id}-gold`;
  const mask = `${id}-mask`;
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--ring-1)' }} />
          <stop offset="0.45" style={{ stopColor: 'var(--ring-2)' }} />
          <stop offset="0.75" style={{ stopColor: 'var(--ring-3)' }} />
          <stop offset="1" style={{ stopColor: 'var(--ring-4)' }} />
        </linearGradient>
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
          <circle
            className={styles.ringReveal}
            cx="100"
            cy="100"
            r="84"
            pathLength={1}
            strokeDasharray="1 1"
            transform="rotate(-90 100 100)"
            style={{ animationTimingFunction: `steps(${RING_BULBS}, end)` }}
          />
        </mask>
      </defs>
      <g className={styles.ringBand}>
        <circle cx="100" cy="100" r="84" fill="none" stroke={`url(#${gold})`} strokeWidth="17" />
        <circle className={styles.ringEdge} cx="100" cy="100" r="75" strokeWidth="1.6" />
        <circle className={styles.ringShine} cx="100" cy="100" r="93" strokeWidth="1.2" opacity="0.7" />
      </g>
      {bulbs && (
        <g transform="rotate(-90 100 100)">
          <circle className={styles.ringOff} cx="100" cy="100" r="84" pathLength={RING_BULBS} strokeDasharray="0 1" />
          <g mask={`url(#${mask})`}>
            <g className={styles.ringLit}>
              <circle className={cx(styles.ringBulbs, styles.ringEven)} cx="100" cy="100" r="84" pathLength={RING_BULBS} strokeDasharray="0 2" />
              <circle
                className={cx(styles.ringBulbs, styles.ringOdd)}
                cx="100"
                cy="100"
                r="84"
                pathLength={RING_BULBS}
                strokeDasharray="0 2"
                strokeDashoffset={1}
              />
            </g>
          </g>
        </g>
      )}
    </svg>
  );
}

/** Bulbs round the banner, about this far apart (CSS px); an even number, so they can chase. */
const BULB_SPACING = 26;
/** The bulbs' line, this far inside the banner's edge (CSS px). */
const BULB_INSET = 14;

/**
 * The banner's frame of bulbs, like the lights round the product in the Week Knallers game (in
 * each campaign's own colours): one
 * open path along the banner's top, round its rounded right side and back along its bottom. No
 * bulbs on its left: the banner runs off the screen's edge there, so the two rows do too (owner).
 * Dotted by round caps on zero-length dashes; `pathLength` makes the count exact. Three copies:
 * all the bulbs off, then the even and the odd ones lit, which the CSS switches on along the
 * path (a growing mask) and then chases.
 */
function BannerLights({ hostRef }: { hostRef: RefObject<HTMLElement | null> }) {
  const maskId = `${useId()}-lights`;
  const [box, setBox] = useState<{ width: number; height: number; radius: number } | null>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const radius = Number.parseFloat(getComputedStyle(host).getPropertyValue('--radius-px')) || 28;
      const next = { width: host.clientWidth, height: host.clientHeight, radius };
      setBox((current) =>
        current && current.width === next.width && current.height === next.height && current.radius === next.radius
          ? current
          : next,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    measure();
    return () => observer.disconnect();
  }, [hostRef]);

  if (!box || box.width < 100 || box.height < 100) return null;
  const i = BULB_INSET;
  const r = Math.max(6, box.radius - i);
  const w = box.width;
  const h = box.height;
  // The rows start half a spacing in from the screen's edge.
  const start = BULB_SPACING / 2;
  const d = `M ${start} ${i} H ${w - i - r} A ${r} ${r} 0 0 1 ${w - i} ${i + r} V ${h - i - r} A ${r} ${r} 0 0 1 ${w - i - r} ${h - i} H ${start}`;
  const length = 2 * (w - i - r - start) + (h - 2 * i - 2 * r) + Math.PI * r;
  const count = Math.max(8, Math.round(length / BULB_SPACING / 2) * 2);
  return (
    <svg className={styles.lights} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false">
      <path className={styles.bulbsOff} d={d} pathLength={count} strokeDasharray="0 1" />
      {/* Switching on: a mask along the same path that grows from its start (top left) to its
          end (bottom left), one bulb per step, so the bulbs light up in their order: along the
          top, down the right side, back along the bottom. */}
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
        <path
          className={styles.lightsReveal}
          d={d}
          pathLength={1}
          strokeDasharray="1 1"
          style={{ animationTimingFunction: `steps(${count}, end)` }}
        />
      </mask>
      <g className={styles.lightsLit} mask={`url(#${maskId})`}>
        <path className={cx(styles.bulbsLit, styles.bulbsEven)} d={d} pathLength={count} strokeDasharray="0 2" />
        <path className={cx(styles.bulbsLit, styles.bulbsOdd)} d={d} pathLength={count} strokeDasharray="0 2" strokeDashoffset={1} />
      </g>
    </svg>
  );
}

/** A recording as a phone (portrait) or a wide screen (landscape). Plays while in view. */
function Screen({ clip, className }: { clip: ScreenClip; className?: string }) {
  return clip.width > clip.height ? (
    <ScreenFrame clip={clip} className={className} />
  ) : (
    <PhoneScreen clip={clip} className={className} />
  );
}

function NotFound() {
  useEffect(() => {
    document.title = `${campaignsPage.notFound.title} · Batakaso`;
  }, []);
  return (
    <div className={styles.notFound}>
      <SiteHeader />
      <Container className={styles.notFoundInner}>
        <h1 className={styles.notFoundTitle}>
          {campaignsPage.notFound.title}
          <span className={styles.dot} aria-hidden="true" />
        </h1>
        <p className={styles.notFoundText}>{campaignsPage.notFound.text}</p>
        <a className={styles.back} href="/campaigns">
          <span aria-hidden="true">←</span> {campaignsPage.notFound.back}
        </a>
      </Container>
    </div>
  );
}

/**
 * /campaigns/<slug>: one campaign's page. Every campaign has the same page (owner, 2026-12-23:
 * the Week Knallers page is the model): a big banner (not the full screen), flush with the
 * screen's left edge, with the game on a screen among the campaign's props; then the chapters,
 * their text alternating sides: 01 Opportunity (text left, its scene from the right edge), 02 The
 * Idea (a sketchbook left, text right), 03 Gameplay (text and a slider left, the game's screens
 * right), 04 Results (a receipt printer left, text right, the figures under them), 05 More cases
 * (the other campaigns, staggered) and the call to action. What differs per campaign is its
 * theme (src/components/campaigns/themes: its colours and with them the look of each section)
 * and its kit (kits/: the props that stand in the banner, the Opportunity scene and the
 * sketchbook). An unknown slug: "Campaign not found".
 */
export function CampaignDetailPage({ slug }: CampaignDetailPageProps) {
  const campaign = findCampaign(slug);
  if (!campaign) return <NotFound />;
  return <Detail campaign={campaign} kit={kitFor(campaign.slug)} />;
}

function Detail({ campaign, kit }: { campaign: Campaign; kit: CampaignKit }) {
  const others = campaigns.filter((item) => item.slug !== campaign.slug);
  const bannerRef = useRef<HTMLElement>(null);
  // The banner's entrance (lights, copy, ring, screen, props) plays once, when it is seen.
  const bannerOn = useRevealOnce(bannerRef, { rootMargin: '0px' });
  const wide = campaign.clip.width > campaign.clip.height;

  useEffect(() => {
    const previous = document.title;
    document.title = `${campaign.title} · Batakaso`;
    return () => {
      document.title = previous;
    };
  }, [campaign.title]);

  const facts = [
    { label: 'Client', value: campaign.facts.client },
    { label: 'Game type', value: campaign.facts.gameType },
    { label: 'Channel', value: campaign.facts.channel },
  ];
  const factIcons = kit.factIcons;
  const intro = campaign.intro;
  // A banner with a headline: the campaign's name stands small over it.
  const headline = intro && 'headline' in intro ? intro : null;

  return (
    <div className={cx(styles.page, themeFor(campaign.slug))} style={campaignColourVars(campaign)}>
      <EnterVeil theme={themeFor(campaign.slug)} />
      {/* The first screen: the header and the banner on a dark gradient of their own. */}
      <div className={cx(styles.hero, firstScreen, kit.banner === 'full' && styles.fullHero, kit.Backdrop && styles.withBackdrop)}>
        {/* The kit's own picture behind the whole first screen (decorative). */}
        {kit.Backdrop && (
          <div className={styles.heroBackdrop} data-on={bannerOn} aria-hidden="true">
            <kit.Backdrop />
          </div>
        )}
        <SiteHeader />

        <section
          ref={bannerRef}
          className={cx(styles.banner, bannerOn && styles.on)}
          data-on={bannerOn}
          aria-labelledby="campaign-title"
        >
          {/* The banner's screen: black until its lights come on, then the campaign's colour (or
              its picture). */}
          <div className={styles.bannerBack} aria-hidden="true">
            <span className={styles.screenLit} />
          </div>
          {kit.lights !== false && <BannerLights hostRef={bannerRef} />}

          <div className={styles.bannerText}>
            {/* The campaign's name: in text, or as its own logo (the kit's). */}
            <h1 id="campaign-title" className={cx(styles.title, kit.logo && styles.logoTitle, headline && styles.eyebrowTitle)}>
              {kit.logo ? (
                <img className={styles.titleLogo} src={kit.logo.src} alt={campaign.title} width={kit.logo.width} height={kit.logo.height} />
              ) : (
                <>
                  {campaign.title}
                  <span className={styles.dot} aria-hidden="true" />
                </>
              )}
            </h1>
            {/* The facts under the title, a line each after its icon (a kit with `factIcons`). */}
            {factIcons && (
              <dl className={styles.factList}>
                {facts.map((fact, index) => (
                  <div key={fact.label} className={styles.factLine}>
                    <dt>
                      <img src={factIcons[index]} alt="" width={64} height={64} />
                      {fact.label}
                    </dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {/* The summary: one sentence; or a headline, a short text and a closing line; or the
                game's steps in a row under their pictures, then a sentence; or split up for a
                quick read (owner): a hook, then short points. */}
            {!intro ? (
              <p className={styles.lead}>{campaign.summary}</p>
            ) : 'phrase' in intro ? (
              <p className={styles.phrase}>{intro.phrase}</p>
            ) : 'headline' in intro ? (
              <>
                <p className={styles.headline}>
                  {intro.headline}
                  <span className={styles.dot} aria-hidden="true" />
                </p>
                <p className={styles.headText}>{intro.text}</p>
                {intro.note && <p className={styles.headNote}>{intro.note}</p>}
              </>
            ) : 'steps' in intro ? (
              <>
                <ol className={styles.steps} role="list">
                  {intro.steps.map((step, index) => {
                    const icon = kit.stepIcons?.[index];
                    return (
                      <li key={step}>
                        {icon && <img src={icon.src} alt="" width={icon.width} height={icon.height} decoding="async" />}
                        <span>{step}</span>
                      </li>
                    );
                  })}
                </ol>
                <p className={styles.stepsText}>{intro.text}</p>
              </>
            ) : (
              <>
                <p className={styles.hook}>{intro.hook}</p>
                {intro.text && <p className={styles.introText}>{intro.text}</p>}
                {intro.points.length > 0 && (
                  <ul className={styles.points} role="list">
                    {intro.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                {intro.note && <p className={styles.hookNote}>{intro.note}</p>}
              </>
            )}
            {/* The facts in one line under the copy (a kit with `facts: 'line'`). */}
            {kit.facts === 'line' && (
              <dl className={styles.factRow}>
                {facts.map((fact) => (
                  <div key={fact.label}>
                    <dt className="visually-hidden">{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          {/* The facts on stickers, top right (owner); under the copy when stacked. */}
          {!factIcons && kit.facts !== false && kit.facts !== 'line' && (
            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt>{fact.label}</dt>
                  {/* A hyphen that never breaks: "Price-guessing" stays one word on the sticker. */}
                  <dd>{fact.value.replace(/-/g, '\u2011')}</dd>
                </div>
              ))}
            </dl>
          )}

          {/* A product shot (decorative), breaking out of the board onto a floor of light: the
              light ring (unless the kit leaves it out), the game's screen in front of it, and the
              campaign's props round it. */}
          {kit.Backdrop ? (
            // The kit's picture is the product shot: only room for it (beside the copy; under it
            // when stacked).
            <div className={styles.backdropRoom} aria-hidden="true" />
          ) : (
            <div className={cx(styles.bannerMedia, wide && styles.wideMedia)} aria-hidden="true">
              <span className={styles.floorLight} />
              {kit.ring !== false && <LightRing className={styles.ring} bulbs={kit.lights !== false} />}
              <span className={styles.floor} />
              <Screen clip={campaign.clip} className={styles.bannerScreen} />
              {kit.BannerProps && <kit.BannerProps />}
            </div>
          )}
        </section>
      </div>

      {/* 01. Opportunity: the text on the left; the campaign's scene from the screen's right edge,
          fading into the dark behind the text, with a sign hanging in it and a printed piece
          standing in front. */}
      <Opportunity campaign={campaign} kit={kit} />

      {/* 02. The Idea, on white (owner): the idea sketched in a notebook, drawn while you watch,
          on the left; the idea in words and what it brings on the right. */}
      <Row index={1} light drawnNumber className={styles.ideaRow} visual={<kit.Sketch className={styles.ideaSketch} />}>
        <p className={styles.ideaCopy}>{campaign.context.concept}</p>
        <ul className={styles.checks} role="list">
          {campaign.context.needs.map((need) => (
            <li key={need}>{need}</li>
          ))}
        </ul>
      </Row>

      {/* 03. Gameplay, on white with The Idea (owner's mockup): the copy and a three-stop slider
          on the left; the game's real screens on three devices on the right, in front as chosen;
          "Watch gameplay" plays the recording. */}
      <section id={CHAPTERS[2].id} className={cx(styles.row, styles.light, styles.demoRow)} aria-labelledby={`${CHAPTERS[2].id}-title`}>
        <GameplayDemo
          heading={<ChapterHeading index={2} />}
          intro={campaign.gameplay.intro}
          clip={campaign.clip}
          title={campaign.title}
          wide={wide}
          Control={kit.GameplayControl}
          Aside={kit.GameplayAside}
          Stage={kit.GameplayStage}
          screens={kit.stops.flatMap((stop) => {
            const still = campaign.gameplay.stills?.find((item) => item.caption === stop.still);
            if (!still && import.meta.env.DEV) {
              console.warn(`CampaignDetailPage: "${campaign.slug}" has no still captioned "${stop.still}" (gameplay.stills); the stop "${stop.label}" is left out.`);
            }
            return still ? [{ label: stop.label, src: still.src }] : [];
          })}
        />
      </section>

      {/* 04. Results (owner's mockup), on the brand's mint: a receipt printer on the left that
          prints the campaign's results as the section is seen, the copy on the right; the
          figures, counting up, across the width under them. */}
      <Results campaign={campaign} kit={kit} />

      {/* The page's end, More cases and the call to action, on one background (the theme's
          `--tail-bg`; the page's dark without one). */}
      <div className={styles.tail}>
        {/* 05. More cases: the other campaigns, staggered, across the width. */}
        <section id={CHAPTERS[4].id} className={styles.more} aria-labelledby={`${CHAPTERS[4].id}-title`}>
          <div className={styles.moreHead}>
            <ChapterHeading index={4} />
            {/* TODO(owner): review copy */}
            <p className={styles.moreIntro}>More games we made for brands, each built around its own goal.</p>
            <a className={styles.allCases} href="/campaigns">
              All campaigns <span aria-hidden="true">→</span>
            </a>
          </div>
          <ul className={styles.cases} role="list" style={{ '--cases': Math.min(4, others.length) } as CSSProperties}>
            {others.map((other) => (
              <li key={other.slug} className={styles.case}>
                <CampaignTile campaign={other} variant="flat" className={styles.caseTile} />
                <p className={styles.caseTitle}>{other.title}</p>
                {other.client !== other.title && <p className={styles.caseClient}>{other.client}</p>}
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.cta} aria-labelledby="campaign-cta">
          <Container className={cx(styles.ctaInner, kit.CtaVisual && styles.ctaWithVisual)}>
            <h2 id="campaign-cta" className={styles.ctaTitle}>
              Want a game like this?
            </h2>
            {/* The button; with something of the campaign's standing on it (the kit's). */}
            <div className={styles.ctaAction}>
              {kit.CtaVisual && (
                <div className={styles.ctaVisual} aria-hidden="true">
                  <kit.CtaVisual />
                </div>
              )}
              <Button href={bookingHref} size="lg" icon={<ArrowRightIcon />}>
                Book a meeting
              </Button>
            </div>
          </Container>
        </section>
      </div>
    </div>
  );
}

/** The barcode on chapter 01's sticker: bar and gap widths, in turn (decorative). */
const BARCODE = [2, 1, 1, 1, 3, 1, 1, 2, 2, 1, 1, 1, 3, 2, 1, 1, 2, 1, 1, 3, 1, 1, 2, 1, 1, 2, 3, 1, 1, 1, 2];

/** The barcode as SVG bars. */
function Barcode({ className }: { className?: string }) {
  let x = 0;
  const bars = BARCODE.map((width, i) => {
    const bar = i % 2 === 0 ? <rect key={i} x={x} y="0" width={width} height="20" /> : null;
    x += width;
    return bar;
  });
  return (
    <svg className={className} viewBox={`0 0 ${x} 20`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {bars}
    </svg>
  );
}

/**
 * A chapter's heading: its number (with `perch`, something standing on it), then its title. The number is on a solid tag in the campaign's
 * accent (`tag`); or handwritten inside a hand-drawn circle, drawn on as the row is seen
 * (`drawn`); or, for chapter 01, in the campaign's own way (its kit's mark): on a product sticker
 * with a barcode that a scanner's light sweeps across (`barcode`), on two letter tiles that turn
 * over (`tiles`), or on a scoreboard (`score`).
 */
function ChapterHeading({ index, mark = 'tag', perch }: { index: number; mark?: 'tag' | 'drawn' | ChapterMark; perch?: ReactNode }) {
  const chapter = CHAPTERS[index];
  if (!chapter) return null;
  const number = chapterNumber(index);
  let numberMark: ReactNode;
  if (mark === 'barcode') {
    numberMark = (
      <span className={styles.sticker}>
        <span className="visually-hidden">Chapter </span>
        {number}
        <Barcode className={styles.barcode} />
        <span className={styles.scanLight} aria-hidden="true" />
      </span>
    );
  } else if (mark === 'tiles' || mark === 'score') {
    numberMark = (
      <span className={mark === 'tiles' ? styles.tilesMark : styles.scoreMark}>
        <span className="visually-hidden">Chapter {number}</span>
        {[...number].map((digit, at) => (
          <span key={at} aria-hidden="true">
            {digit}
          </span>
        ))}
      </span>
    );
  } else if (mark === 'ticket') {
    numberMark = (
      <span className={styles.ticketMark}>
        <span className={styles.ticketMarkFace}>
          <span className="visually-hidden">Chapter </span>
          {number}
        </span>
      </span>
    );
  } else if (mark === 'drawn') {
    numberMark = (
      <span className={styles.drawnNumber}>
        <span className="visually-hidden">Chapter </span>
        {/* The circle is placed on the number itself, centred on it. */}
        <span className={styles.drawnDigits}>
          {number}
          <svg className={styles.drawnCircle} viewBox="0 0 120 64" aria-hidden="true" focusable="false">
            <path className={styles.circleLine} pathLength={1} d="M70 8 C34 4 8 14 8 32 C8 50 36 58 66 56 C96 54 112 42 110 28 C108 14 88 8 62 10" />
            <path className={styles.swoosh} pathLength={1} d="M14 58 C44 62 84 60 118 52" />
          </svg>
        </span>
      </span>
    );
  } else {
    numberMark = (
      <span className={styles.number}>
        <span className="visually-hidden">Chapter </span>
        {number}
      </span>
    );
  }
  return (
    <h2 id={`${chapter.id}-title`} className={styles.heading}>
      {/* The number; with something of the campaign's standing on it (decorative). */}
      {perch ? (
        <span className={styles.perched}>
          <span className={styles.perch} aria-hidden="true">
            {perch}
          </span>
          {numberMark}
        </span>
      ) : (
        numberMark
      )}
      <span className={styles.headingText}>{chapter.title}</span>
    </h2>
  );
}

/**
 * 01. Opportunity, full width (owner): the text on the left; the campaign's scene (its kit's: a
 * photo of the store, or a drawn one) fills the section from the screen's right edge and fades
 * into the page's dark where the text is, a soft light in the campaign's colour along its top; a
 * sign hangs in it on two wires and sways a little; a printed piece stands in front (a kit can
 * leave both out, and bring the chapter's whole picture itself: `scene: 'picture'`). The text
 * rises in, the sign swings in and the printed piece slides in, the first time the section is
 * seen.
 */
function Opportunity({ campaign, kit }: { campaign: Campaign; kit: CampaignKit }) {
  const ref = useRef<HTMLElement>(null);
  const revealed = useRevealOnce(ref, { rootMargin: '0px 0px -20% 0px' });
  const chapter = CHAPTERS[0];
  return (
    <section
      ref={ref}
      id={chapter.id}
      className={cx(
        styles.opportunity,
        kit.scene === 'framed' && styles.framedScene,
        kit.scene === 'picture' && styles.pictureScene,
        kit.MarkPerch && styles.withPerch,
        revealed && styles.revealed,
      )}
      data-revealed={revealed}
      aria-labelledby={`${chapter.id}-title`}
    >
      <div className={styles.oppScene} aria-hidden="true">
        <kit.Scene />
      </div>
      {/* Outside the scene's fade, so they stay solid: the sign high up (if the campaign has
          one), the printed piece in front. */}
      {kit.Sign && (
        <span className={styles.oppSign} aria-hidden="true">
          <kit.Sign />
        </span>
      )}
      {kit.Print && (
        <div className={styles.flyer} aria-hidden="true">
          <kit.Print />
        </div>
      )}
      <div className={styles.oppText}>
        <ChapterHeading index={0} mark={kit.mark} perch={kit.MarkPerch && <kit.MarkPerch />} />
        <div className={styles.prose}>
          {campaign.opportunity.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * One chapter as a row: its text and a big panel that runs off the screen's edge on its side, on
 * the page's dark or, with `light`, on white. Both slide in from their side the first time the
 * row is seen.
 */
function Row({
  index,
  light = false,
  drawnNumber = false,
  visualDelay = 0,
  className,
  visual,
  children,
}: {
  index: number;
  className?: string;
  /** A light section: white background, dark text. */
  light?: boolean;
  /** The heading's number handwritten in a drawn circle. */
  drawnNumber?: boolean;
  /** The visual comes in this long after the text (ms): The Idea's notebook (owner). */
  visualDelay?: number;
  visual: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const revealed = useRevealOnce(ref, { rootMargin: '0px 0px -20% 0px' });
  const chapter = CHAPTERS[index];
  if (!chapter) return null;
  return (
    <section
      ref={ref}
      id={chapter.id}
      className={cx(styles.row, light && styles.light, revealed && styles.revealed, className)}
      data-revealed={revealed}
      style={visualDelay ? ({ '--visual-delay': `${visualDelay}ms` } as CSSProperties) : undefined}
      aria-labelledby={`${chapter.id}-title`}
    >
      <div className={styles.text}>
        <ChapterHeading index={index} mark={drawnNumber ? 'drawn' : 'tag'} />
        {children}
      </div>
      <div className={styles.visual}>{visual}</div>
    </section>
  );
}

/** 04's note, from the owner's mockup. TODO(owner): the note goes once the figures are real. */
const RESULTS_NOTE = 'Illustrative figures — replace with verified campaign results.';
/** When the figures start counting up, after the section is seen (ms): as the paper prints. */
const COUNT_AT = 500;
const COUNT_MS = 1500;

/**
 * 04. Results (owner's mockup): on the brand's mint, tucked under the white card above. A receipt
 * printer (from the owner's mockup) on the left that prints the campaign's results, paper feeding
 * out of its slot in jerks, as the section is seen; on the right the chapter's number after the
 * campaign's icon (its kit's: a barcode scanner for the supermarket), "Results.", the copy; then
 * the three figures, counting up, between upright rules; the note that they are illustrative (or
 * the campaign's own note) and a link to the client portal. A kit with `results: 'plain'` shows
 * no picture: the heading on the left, the copy on the right, a rule under them.
 */
function Results({ campaign, kit }: { campaign: Campaign; kit: CampaignKit }) {
  const ref = useRef<HTMLElement>(null);
  const revealed = useRevealOnce(ref, { rootMargin: '0px 0px -20% 0px' });
  const chapter = CHAPTERS[3];
  if (!chapter) return null;
  return (
    <section
      ref={ref}
      id={chapter.id}
      className={cx(styles.results, kit.results === 'plain' && styles.plainResults, revealed && styles.revealed)}
      data-revealed={revealed}
      aria-labelledby={`${chapter.id}-title`}
    >
      <div className={styles.resultsTop}>
        <div className={styles.resultsText}>
          <h2 id={`${chapter.id}-title`} className={styles.resultsHeading}>
            <span className={styles.resultsEyebrow}>
              <kit.ResultsIcon className={styles.scanner} />
              <span className={styles.resultsSep} aria-hidden="true" />
              <span>
                <span className="visually-hidden">Chapter </span>
                {chapterNumber(3)}
              </span>
            </span>
            <span className={styles.resultsTitle}>
              {chapter.title}
              <span aria-hidden="true">.</span>
            </span>
          </h2>
          <p className={styles.resultsIntro}>{campaign.results.portal ?? campaign.results.intro}</p>
        </div>
        {kit.results === 'plain' ? null : kit.ResultsVisual ? (
          <div className={styles.resultsVisual} aria-hidden="true">
            <kit.ResultsVisual />
          </div>
        ) : (
          <ReceiptPrinter brand={kit.paperBrand ?? [campaign.title, '']} />
        )}
      </div>

      {/* TODO(owner): every figure is a placeholder and must be real before launch. */}
      <dl className={styles.resultsFigures}>
        {campaign.results.metrics.map((metric) => (
          <div key={metric.label} className={styles.resultsFigure}>
            <dt>{metric.label}</dt>
            <dd>
              <CountUp value={metric.value} on={revealed} />
            </dd>
          </div>
        ))}
      </dl>

      <div className={styles.resultsFoot}>
        <p>{campaign.results.note ?? RESULTS_NOTE}</p>
        <span className={styles.resultsLine} aria-hidden="true" />
        <a className={styles.resultsLink} href="/#client-portal">
          Explore the client portal
        </a>
      </div>
    </section>
  );
}

/** The paper's torn top edge, as a clip path: teeth across it. */
const PAPER_TEETH = 18;
const PAPER_EDGE = `polygon(${[
  ...Array.from({ length: PAPER_TEETH * 2 + 1 }, (_, i) => `${((i / (PAPER_TEETH * 2)) * 100).toFixed(2)}% ${i % 2 ? '0%' : '2.6%'}`),
  '100% 100%',
  '0% 100%',
].join(', ')})`;

/**
 * The receipt printer (the owner's mockup's, the paper taken off it) and its paper, headed with
 * the campaign's name (`brand`, on two lines): the paper
 * stands in the slot, leaning with the printer's perspective, and feeds out of it (from under the
 * printer's front, the same picture cut below the slot) when the section is seen; its bars rise
 * once it is out. Decorative: the figures below say it.
 */
function ReceiptPrinter({ brand }: { brand: readonly [string, string] }) {
  return (
    <div className={styles.printer} aria-hidden="true">
      <img className={styles.printerBody} src={receiptPrinter} alt="" width={660} height={385} loading="lazy" decoding="async" />
      <div className={styles.paperSlot}>
        <div className={styles.paper} style={{ clipPath: PAPER_EDGE }}>
          <span className={styles.paperBrand}>
            {brand[0]}
            <br />
            {brand[1]}
            <svg className={styles.paperRays} viewBox="0 0 24 16" aria-hidden="true" focusable="false">
              <path d="M2 14 7 2M10 15l7-9M14 16l9-4" />
            </svg>
          </span>
          <span className={styles.paperTitle}>
            Campaign
            <br />
            results
          </span>
          <span className={styles.paperRule} />
          <span className={styles.paperChart}>
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
      <img className={cx(styles.printerBody, styles.printerFront)} src={receiptPrinter} alt="" width={660} height={385} loading="lazy" decoding="async" />
    </div>
  );
}

/**
 * A figure that counts up from 0 to its value (as written: "8,900", "3.4", "27%") once `on`;
 * screen readers get the value itself. Reduced motion: the value at once.
 */
function CountUp({ value, on }: { value: string; on: boolean }) {
  const match = /^(\D*)([\d.,]+)(.*)$/.exec(value);
  const target = match ? Number((match[2] ?? '').replace(/,/g, '')) : 0;
  const decimals = match ? ((match[2] ?? '').split('.')[1] ?? '').length : 0;
  const grouped = match ? (match[2] ?? '').includes(',') : false;
  const format = (n: number) =>
    `${match?.[1] ?? ''}${n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped })}${match?.[3] ?? ''}`;
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(() => (match && !reduced ? format(0) : value));

  useEffect(() => {
    if (!on || !match || reduced) return;
    let frame = 0;
    let start = -1;
    const step = (now: number) => {
      if (start < 0) start = now + COUNT_AT;
      const k = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
      setShown(format(target * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // `format`, `match` and `target` follow from `value`.
  }, [on, value, reduced]);

  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="visually-hidden">{value}</span>
    </>
  );
}
