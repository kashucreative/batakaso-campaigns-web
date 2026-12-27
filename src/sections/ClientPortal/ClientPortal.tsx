import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type RefObject,
} from 'react';
import { Wordmark } from '../../components/brand/Wordmark';
import { Container } from '../../components/layout/Container';
import {
  clientPortal,
  PORTAL_CHART_MAX,
  PORTAL_DAYS,
  type CampaignStats,
  type PortalCampaign,
  type PortalNavIcon,
} from '../../content/clientPortal';
import { useEntryReplay, type EntryState } from '../../hooks/useEntryReplay';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import { createRandom, hashString } from '../../lib/random';
import styles from './ClientPortal.module.css';
import { useBinaryDecode, type ChartGeometry, type DecodeRun } from './useBinaryDecode';

/** The entrance starts once the section's top is above this share of the viewport, from below. */
const START_LINE = 0.25;
/** How long the numbers and the chart take to glide to another campaign's data (ms). */
const SWITCH_MS = 550;

/** The chart's drawing box (viewBox units) and its plot area. */
const CHART_W = 320;
const CHART_H = 110;
const PLOT_TOP = 8;
const PLOT_BOTTOM = 104;
const CHART_GEOMETRY: ChartGeometry = {
  width: CHART_W,
  height: CHART_H,
  plotTop: PLOT_TOP,
  plotBottom: PLOT_BOTTOM,
  max: PORTAL_CHART_MAX,
};

const ZERO_SERIES: readonly number[] = Array.from({ length: PORTAL_DAYS }, () => 0);
const numberFormat = new Intl.NumberFormat('en-US');

/**
 * "One login. Every campaign.": the login every Batakaso client gets, on the hero's dark
 * (with its soft green and white light; `Stage`, decorative). Centred: the title
 * (the second part in the aqua accent), a paragraph and the checked items as a centred row of
 * pills; under them, centred and wide, a white app window, the client's dashboard: a sidebar
 * (wordmark, "Client portal", the nav, the client's chip) and a main area with KPI tiles, a
 * plays-per-day chart, the top products (or prizes), the campaign list and role chips. The
 * client and its numbers are fictional (`clientPortal.ts`).
 *
 * The campaign rows are real buttons (`aria-pressed`): choosing one with numbers replays the
 * binary decode (below) for that campaign's data, shorter and timed from the click (about
 * 1.5 s; again on every click, a new click restarting it, mid-entrance too). Choosing the
 * draft, which has no numbers yet, glides the KPIs and the chart to its empty state.
 *
 * Entrance (replays like the other sections, useEntryReplay): the title comes in as flickering 0s and 1s that turn into its letters left to right (TitleBits;
 * the real title stays for assistive tech), the paragraph writes itself out letter by letter
 * (TypedText), the items pop in one by one with their checks drawing; the window rises
 * in, the sidebar's items slide in, the tiles and boxes come up, the line draws itself and its
 * fill fades in, the rows slide in, the bars grow, then the chips pop in (the last ends it).
 * The first entrance of a page view also "decodes" the data (useBinaryDecode): the KPI numbers
 * scramble as green 0s and 1s and resolve left to right, the chart's area is a field of
 * flickering digits that dissolves as the line draws through it, and the bars stream in as rows
 * of digits that solidify into the bars. Choosing a campaign mid-entrance ends that decode and
 * starts a replay. A replay does the same from the click (the `replay` and `replayCode`
 * classes; the chart's line, fill and dot, the KPI numbers and the bars are remounted, keyed by
 * the replay's run, so their animations start afresh). The digits are aria-hidden; the
 * accessible names and values stay the real ones throughout. Reduced motion and print: static
 * and complete, no digits and no drawing; choosing a campaign just switches the numbers.
 */
export function ClientPortal() {
  const titleId = useId();
  const gradientId = `portal-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const sectionRef = useRef<HTMLElement>(null);
  const lastChipRef = useRef<HTMLLIElement>(null);
  const chartCodeRef = useRef<HTMLCanvasElement>(null);
  const kpiCodeRefs = useRef<(HTMLElement | null)[]>([]);
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  // Latch: reduced motion at any moment means static from then on.
  if (reducedMotion && !stillForGood) setStillForGood(true);
  const [entry, finishEntry] = useEntryReplay(sectionRef, { disabled: stillForGood, startLine: START_LINE });
  const { title, summary, items, dashboard } = clientPortal;

  // The chosen campaign; a reset of the entrance goes back to the first one, so a replay
  // shows the same dashboard. Set while rendering, so it lands with the entrance's classes.
  const [campaignId, setCampaignId] = useState<string>(dashboard.initialCampaign);
  // `switched`: the visitor has chosen a campaign since the last reset (new bars then grow in).
  const [switched, setSwitched] = useState(false);
  // The binary decode plays once per page view: spent once an entrance has played (or been cut off).
  const [decodeSpent, setDecodeSpent] = useState(false);
  // The replays of the decode, one per click on a campaign with numbers. `run` only ever counts
  // up: it keys the elements whose animations a replay restarts. `live`: the replay's loop and
  // digits run. `held`: a replay has started since the last reset (see `replayHeld`).
  const [replay, setReplay] = useState({ run: 0, live: false, held: false });
  const [seenEntry, setSeenEntry] = useState(entry);
  if (entry !== seenEntry) {
    setSeenEntry(entry);
    if (seenEntry === 'playing') setDecodeSpent(true);
    if (entry === 'waiting') {
      setCampaignId(dashboard.initialCampaign);
      setSwitched(false);
      setReplay((current) => ({ ...current, live: false, held: false }));
    }
  }
  const campaign =
    dashboard.campaigns.find((entryCampaign) => entryCampaign.id === campaignId) ?? dashboard.campaigns[0];
  // Choosing a campaign mid-entrance ends the entrance's decode at once (a replay takes over).
  const decoding = entry === 'playing' && !decodeSpent && !switched;
  const motionOk = !stillForGood && entry !== 'waiting';
  // While a replay runs, the numbers and the line jump to the new values (the digits and the
  // redraw reveal them) instead of gliding: the glide's `still`.
  const replaying = motionOk && replay.live;
  // The replay's redraw (line, fill, dot, bars) keeps its timing until the entrance under way
  // has ended too: dropping it mid-entrance would hand those elements back to the entrance's
  // timeline, which would hide them again and replay them late.
  const replayHeld = motionOk && replay.held && (replay.live || entry === 'playing');
  const run: DecodeRun | null = decoding
    ? { mode: 'entrance', id: 0 }
    : replaying
      ? { mode: 'replay', id: replay.run }
      : null;
  const stats = campaign?.stats ?? null;
  const finals = stats ? kpiTargets(stats) : null;
  useBinaryDecode(run, {
    rootRef: sectionRef,
    canvasRef: chartCodeRef,
    kpiRefs: kpiCodeRefs,
    data: {
      kpis: KPI_FORMATS.map((format, index) => (finals ? format(finals[index] ?? 0) : '—')),
      series: stats?.playsPerDay ?? ZERO_SERIES,
    },
    geometry: CHART_GEOMETRY,
    onEnd: (ended) => {
      if (ended.mode !== 'replay') return;
      setReplay((current) => (current.run === ended.id && current.live ? { ...current, live: false } : current));
    },
  });

  const chooseCampaign = (row: PortalCampaign) => {
    setCampaignId(row.id);
    setSwitched(true);
    if (row.stats && motionOk) {
      // A campaign with numbers: decode it again, from this click.
      setReplay((current) => ({ run: current.run + 1, live: true, held: true }));
    } else {
      // A draft (or no motion): a plain switch; a replay under way stops.
      setReplay((current) => (current.live ? { ...current, live: false } : current));
    }
  };

  // The last chip pops in last: its animation ends the entrance.
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (entry === 'playing' && event.target === lastChipRef.current) finishEntry();
  };

  const order = (index: number) => ({ '--i': index }) as CSSProperties;

  return (
    <section
      ref={sectionRef}
      id={clientPortal.id}
      className={cx(
        styles.portal,
        entry !== 'done' && styles.motion,
        entry !== 'waiting' && styles.on,
        switched && styles.switched,
        decoding && styles.decode,
        replayHeld && styles.replay,
        replaying && styles.replayCode,
      )}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      <Stage />
      <Container>
        <div className={styles.inner}>
          <div className={styles.head}>
            <h2 id={titleId} className={styles.title}>
              <span className="visually-hidden">{title.join(' ')}</span>
              <TitleBits lines={title} />
            </h2>
            <p className={styles.summary}>
              <span className="visually-hidden">{summary}</span>
              <TypedText text={summary} />
            </p>
            <ul role="list" className={styles.items}>
              {items.map((item, index) => (
                <li key={item} className={styles.item} style={order(index)}>
                  <svg className={styles.check} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                    <path d="M4.5 10.5l3.75 3.75L15.75 6" pathLength={1} />
                  </svg>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.panel}>
            <div className={styles.window} role="group" aria-label={dashboard.label}>
              <Sidebar />

              <div className={styles.main}>
                <div className={styles.mainHead}>
                  <p className={styles.mainTitle}>
                    {dashboard.client} <span className={styles.mainTitleSep}>·</span> {dashboard.page}
                  </p>
                  <span className={styles.range}>
                    <NavIcon icon="calendar" />
                    {dashboard.range}
                  </span>
                </div>

                <Kpis
                  campaign={campaign}
                  entry={entry}
                  still={stillForGood || replaying}
                  decoding={run !== null}
                  runKey={replay.run}
                  codeRefs={kpiCodeRefs}
                />

                <div className={styles.insights}>
                  <PlaysChart
                    campaign={campaign}
                    entry={entry}
                    still={stillForGood || replaying}
                    gradientId={gradientId}
                    runKey={replay.run}
                    codeRef={run ? chartCodeRef : null}
                  />
                  <TopItems campaign={campaign} decoding={run !== null} runKey={replay.run} />
                </div>

                <div className={styles.campaigns}>
                  <div className={styles.listHead} aria-hidden="true">
                    <span>{dashboard.list.campaign}</span>
                    <span className={styles.num}>{dashboard.list.plays}</span>
                    <span className={cx(styles.num, styles.signUpsCol)}>{dashboard.list.signUps}</span>
                    <span className={styles.statusCol}>{dashboard.list.status}</span>
                  </div>
                  <ul role="list" className={styles.rows} aria-label={dashboard.list.label}>
                    {dashboard.campaigns.map((row, index) => {
                      const plays = row.stats ? numberFormat.format(sum(row.stats.playsPerDay)) : '—';
                      const signUps = row.stats ? numberFormat.format(row.stats.signUps) : '—';
                      const status = dashboard.status[row.status];
                      return (
                        <li key={row.id} className={styles.row} style={order(index)}>
                          <button
                            type="button"
                            className={styles.rowButton}
                            aria-pressed={row.id === campaign?.id}
                            aria-label={
                              row.stats
                                ? `${row.name}: ${plays} plays, ${signUps} sign-ups, ${status}`
                                : `${row.name}: ${status}, no numbers yet`
                            }
                            onClick={() => chooseCampaign(row)}
                          >
                            <span className={styles.rowName}>{row.name}</span>
                            <span className={styles.num}>{plays}</span>
                            <span className={cx(styles.num, styles.signUpsCol)}>{signUps}</span>
                            <span className={styles.statusCol}>
                              <span className={cx(styles.status, styles[row.status])}>{status}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <ul role="list" className={styles.chips}>
                  {dashboard.chips.map((chip, index) => (
                    <li
                      key={chip}
                      ref={index === dashboard.chips.length - 1 ? lastChipRef : undefined}
                      className={cx(styles.chip, index === dashboard.chips.length - 1 && styles.chipLink)}
                      style={order(index)}
                    >
                      {index === dashboard.chips.length - 1 && <NavIcon icon="link" />}
                      {chip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/** The stage behind the section (decorative): the mint and two soft pools of light at the top. */
function Stage() {
  return <div className={styles.stage} aria-hidden="true" />;
}

/** The window's sidebar: the wordmark, the portal's name, the nav (Overview active) and the client. Decorative. */
function Sidebar() {
  const { dashboard } = clientPortal;
  const order = (index: number) => ({ '--i': index }) as CSSProperties;
  return (
    <div className={styles.sidebar} aria-hidden="true">
      <div className={cx(styles.sideItem, styles.brand)} style={order(0)}>
        <Wordmark href={null} className={styles.wordmark} />
        <span className={styles.brandMark} />
      </div>
      <span className={cx(styles.sideItem, styles.sideLabel)} style={order(1)}>
        {dashboard.portalLabel}
      </span>
      <ul role="list" className={styles.nav}>
        {dashboard.nav.map((item, index) => (
          <li
            key={item.icon}
            className={cx(styles.sideItem, styles.navItem, index === 0 && styles.navActive)}
            style={order(2 + index)}
          >
            <NavIcon icon={item.icon} />
            <span className={styles.navLabel}>{item.label}</span>
          </li>
        ))}
      </ul>
      <div className={cx(styles.sideItem, styles.user)} style={order(2 + dashboard.nav.length)}>
        <span className={styles.avatar}>{dashboard.clientInitials}</span>
        <span className={styles.navLabel}>{dashboard.client}</span>
      </div>
    </div>
  );
}

/** The KPI tiles' numbers, in their order: players, plays, sign-ups, average play time (s). */
function kpiTargets(stats: CampaignStats): number[] {
  return [stats.players, sum(stats.playsPerDay), stats.signUps, stats.avgPlaySeconds];
}

const KPI_FORMATS: readonly ((value: number) => string)[] = [formatCount, formatCount, formatCount, formatDuration];

/**
 * The KPI tiles: players, plays, sign-ups and average play time, each with its change. While
 * `decoding`, each tile also holds an empty code span (aria-hidden) whose text only
 * useBinaryDecode writes; the CSS shows it over the (hidden) number until the swap. The number
 * and its code are keyed by `runKey`, so a replay starts their animations afresh.
 */
function Kpis({
  campaign,
  entry,
  still,
  decoding,
  runKey,
  codeRefs,
}: {
  campaign: PortalCampaign | undefined;
  entry: EntryState;
  still: boolean;
  decoding: boolean;
  runKey: number;
  codeRefs: RefObject<(HTMLElement | null)[]>;
}) {
  const { kpis: labels } = clientPortal.dashboard;
  const stats = campaign?.stats ?? null;
  const targets = useMemo(() => (stats ? kpiTargets(stats) : [0, 0, 0, 0]), [stats]);
  const values = useGlide(targets, { entry, still });
  const tiles = [
    { label: labels.players, delta: stats?.deltas.players },
    { label: labels.plays, delta: stats?.deltas.plays },
    { label: labels.signUps, delta: stats?.deltas.signUps },
    { label: labels.avgPlayTime, delta: stats?.deltas.avgPlayTime },
  ];

  return (
    <ul role="list" className={styles.kpis}>
      {tiles.map((tile, index) => {
        const format = KPI_FORMATS[index] ?? formatCount;
        const final = stats ? format(targets[index] ?? 0) : '—';
        return (
          <li key={tile.label} className={styles.kpi} style={{ '--i': index } as CSSProperties}>
            <span className={styles.kpiLabel}>{tile.label}</span>
            <span key={`value-${runKey}`} className={styles.kpiValue} aria-hidden="true">
              {stats ? format(values[index] ?? 0) : '—'}
            </span>
            {decoding && (
              <span
                key={`code-${runKey}`}
                ref={(element) => {
                  codeRefs.current[index] = element;
                }}
                className={styles.kpiCode}
                aria-hidden="true"
              />
            )}
            <span className={styles.kpiFinal}>{final}</span>
            {tile.delta !== undefined ? (
              <span className={cx(styles.delta, tile.delta < 0 && styles.deltaDown)}>
                <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
                  <path d={tile.delta < 0 ? 'M5 8V2M2.5 5.5 5 8l2.5-2.5' : 'M5 2v6M2.5 4.5 5 2l2.5 2.5'} />
                </svg>
                {formatDelta(tile.delta)}
              </span>
            ) : (
              // No change to show (a draft): the line keeps its room, so the tiles keep their height.
              <span className={styles.delta} aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Plays per day over the last 30 days: a smooth line over a soft fill, the last day marked. The
 * line, fill, dot and digits' canvas are keyed by `runKey`, so a replay draws them afresh.
 */
function PlaysChart({
  campaign,
  entry,
  still,
  gradientId,
  runKey,
  codeRef,
}: {
  campaign: PortalCampaign | undefined;
  entry: EntryState;
  still: boolean;
  gradientId: string;
  runKey: number;
  /** While decoding: the canvas for the chart's digits (useBinaryDecode draws on it). */
  codeRef: RefObject<HTMLCanvasElement | null> | null;
}) {
  const { chart } = clientPortal.dashboard;
  const targets = campaign?.stats?.playsPerDay ?? ZERO_SERIES;
  const values = useGlide(targets, { entry, still });
  const { line, area, end } = chartPaths(values);
  const name = campaign?.name ?? '';

  return (
    <div className={cx(styles.box, styles.chart)}>
      <div className={styles.boxHead}>
        <p className={styles.boxTitle}>{chart.title}</p>
        <span className={styles.boxNote}>{name}</span>
      </div>
      <div className={styles.plot}>
        <svg
          className={styles.chartSvg}
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          role="img"
          aria-label={`${chart.title}, ${name}, ${clientPortal.dashboard.range.toLowerCase()}`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className={styles.fillTop} />
              <stop offset="1" className={styles.fillBottom} />
            </linearGradient>
          </defs>
          <g className={styles.gridLines}>
            {[PLOT_TOP, (PLOT_TOP + PLOT_BOTTOM) / 2, PLOT_BOTTOM].map((y) => (
              <line key={y} x1="0" x2={CHART_W} y1={y} y2={y} />
            ))}
          </g>
          <path key={`area-${runKey}`} className={styles.area} d={area} fill={`url(#${gradientId})`} />
          <path key={`line-${runKey}`} className={styles.line} d={line} pathLength={1} />
          <circle key={`dot-${runKey}`} className={styles.endDot} cx={end.x} cy={end.y} r="4" />
        </svg>
        {codeRef && <canvas key={runKey} ref={codeRef} className={styles.chartCode} aria-hidden="true" />}
        {!campaign?.stats && <p className={styles.chartEmpty}>{chart.empty}</p>}
      </div>
      <div className={styles.axis} aria-hidden="true">
        <span>{chart.from}</span>
        <span>{chart.to}</span>
      </div>
    </div>
  );
}

/**
 * The selected campaign's top products (or prizes), as horizontal bars of their share of plays.
 * While `decoding`, each bar also holds a row of digits (aria-hidden) that streams in along the
 * bar's length and dissolves as the bar grows (CSS).
 */
function TopItems({
  campaign,
  decoding,
  runKey,
}: {
  campaign: PortalCampaign | undefined;
  decoding: boolean;
  runKey: number;
}) {
  const stats = campaign?.stats ?? null;
  const top = stats ? Math.max(...stats.topItems.map((item) => item.share)) : 1;
  return (
    <div className={cx(styles.box, styles.products)}>
      <div className={styles.boxHead}>
        <p className={styles.boxTitle}>{stats?.topLabel ?? clientPortal.dashboard.topLabel}</p>
        {!stats && <span className={styles.boxNote}>{clientPortal.dashboard.noData}</span>}
      </div>
      {stats ? (
        // Keyed by campaign and replay run: a new campaign's bars (or a replay's) grow in afresh.
        <ul key={`${campaign?.id}-${runKey}`} role="list" className={styles.bars}>
          {stats.topItems.map((item, index) => (
            <li
              key={item.name}
              className={styles.bar}
              style={{ '--i': index, '--v': item.share / top } as CSSProperties}
            >
              <span className={styles.barName}>{item.name}</span>
              <span className={styles.barValue}>{item.share}%</span>
              <span className={styles.barTrack} aria-hidden="true">
                <span className={styles.barFill} />
              </span>
              {decoding && (
                <span className={styles.barCode} aria-hidden="true">
                  <span className={styles.barBits}>{bitsFor(item.name)}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        // A draft: the same rows, empty, so the panel keeps its size.
        <ul role="list" className={styles.bars} aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <li key={index} className={styles.bar}>
              <span className={styles.barSkeleton} />
              <span className={styles.barTrack} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The small line icons of the sidebar and chips (16 x 16, drawn in the current colour). */
function NavIcon({ icon }: { icon: PortalNavIcon | 'calendar' | 'link' }) {
  return (
    <svg className={styles.icon} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {icon === 'overview' && <path d="M2.5 2.5h4.5v5H2.5zM9 2.5h4.5v3H9zM9 7.5h4.5v6H9zM2.5 9.5h4.5v4H2.5z" />}
      {icon === 'campaigns' && <path d="M2.5 6.5 11 3v10L2.5 9.5zM2.5 6.5v3M5 10.3 6 13.5h2l-.8-2.6M11 6.2a2 2 0 0 1 0 3.6" />}
      {icon === 'products' && <path d="M2 5.5 8 2.5l6 3v5l-6 3-6-3zM2 5.5l6 3 6-3M8 8.5v5" />}
      {icon === 'players' && (
        <path d="M6 7.5a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5ZM2 13.5c.4-2.2 2-3.5 4-3.5s3.6 1.3 4 3.5M10.5 3.2a2.25 2.25 0 0 1 0 4.1M12 10.2c1.2.4 2 1.6 2.2 3.3" />
      )}
      {icon === 'calendar' && <path d="M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3" />}
      {icon === 'link' && (
        <path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.8.8M9.2 6.8a2.6 2.6 0 0 0-3.7 0L3.3 9a2.6 2.6 0 0 0 3.7 3.7l.8-.8" />
      )}
    </svg>
  );
}

/**
 * Numbers that glide to their targets: they stand at their targets (in the entrance too; the
 * decode covers them there), and on new targets (another campaign) they glide from where they
 * are. Still or reset: straight to the targets. One requestAnimationFrame loop, cancelled on a
 * new glide, a reset and unmount. New targets must be a new array.
 */
function useGlide(
  targets: readonly number[],
  { entry, still }: { entry: EntryState; still: boolean },
): readonly number[] {
  const [values, setValues] = useState<readonly number[]>(targets);
  const valuesRef = useRef(values);
  const frameRef = useRef(0);
  const seenRef = useRef(targets);

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  useEffect(() => {
    const seen = seenRef.current;
    seenRef.current = targets;
    const set = (next: readonly number[]) => {
      valuesRef.current = next;
      setValues(next);
    };

    if (still || entry === 'waiting') {
      cancelAnimationFrame(frameRef.current);
      set(targets);
    } else if (seen !== targets) {
      cancelAnimationFrame(frameRef.current);
      const from = valuesRef.current;
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / SWITCH_MS);
        const eased = 1 - (1 - progress) ** 3;
        set(targets.map((target, index) => {
          const origin = from[index] ?? 0;
          return origin + (target - origin) * eased;
        }));
        if (progress < 1) frameRef.current = requestAnimationFrame(step);
      };
      frameRef.current = requestAnimationFrame(step);
    }
    // Otherwise (the entrance starting or ending): a glide under way runs on to its end.
  }, [targets, entry, still]);

  return values;
}

/** A bar's row of digits for the decode: the same for the same name on every load. */
function bitsFor(name: string): string {
  const random = createRandom(hashString(name));
  return Array.from({ length: 64 }, () => (random() < 0.5 ? '0' : '1')).join('');
}

/** The chart's line (a smooth curve through the days), its fill down to the base, and the last point. */
function chartPaths(values: readonly number[]) {
  const span = PLOT_BOTTOM - PLOT_TOP;
  const points = values.map((value, index) => ({
    x: (index / (values.length - 1)) * CHART_W,
    y: PLOT_BOTTOM - (Math.min(value, PORTAL_CHART_MAX) / PORTAL_CHART_MAX) * span,
  }));
  // Catmull-Rom through the points, as cubic Béziers (a gentle tension, kept inside the plot).
  let line = '';
  points.forEach((point, index) => {
    if (index === 0) {
      line = `M${round(point.x)} ${round(point.y)}`;
      return;
    }
    const p0 = points[index - 2] ?? points[index - 1] ?? point;
    const p1 = points[index - 1] ?? point;
    const p3 = points[index + 1] ?? point;
    const clampY = (y: number) => Math.min(PLOT_BOTTOM, Math.max(PLOT_TOP, y));
    const c1 = { x: p1.x + (point.x - p0.x) / 6, y: clampY(p1.y + (point.y - p0.y) / 6) };
    const c2 = { x: point.x - (p3.x - p1.x) / 6, y: clampY(point.y - (p3.y - p1.y) / 6) };
    line += ` C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${round(point.x)} ${round(point.y)}`;
  });
  const area = `${line} L${CHART_W} ${PLOT_BOTTOM} L0 ${PLOT_BOTTOM} Z`;
  const end = points[points.length - 1] ?? { x: CHART_W, y: PLOT_BOTTOM };
  return { line, area, end };
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatCount(value: number): string {
  return numberFormat.format(Math.round(value));
}

/** Seconds as "1m 44s". */
function formatDuration(value: number): string {
  const seconds = Math.round(value);
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${String(seconds % 60).padStart(2, '0')}s` : `${seconds}s`;
}

/** A change in %, with a real minus sign. */
function formatDelta(value: number): string {
  return value < 0 ? `\u2212${Math.abs(value)}%` : `+${value}%`;
}

/**
 * The title as the entrance shows it (aria-hidden: the h2 also holds the real text): one span
 * per letter, numbered across both lines (--c), each with two bits (data-b0, data-b1) that
 * flicker over it until its turn comes (the CSS module). The bits are the same on every load.
 */
function TitleBits({ lines }: { lines: readonly string[] }) {
  let count = 0;
  return (
    <span aria-hidden="true">
      {lines.map((line, lineIndex) => (
        <Fragment key={line}>
          {lineIndex > 0 && ' '}
          <span className={cx(styles.titleLine, lineIndex > 0 && styles.titleColour)}>
            {Array.from(line).map((char, charIndex) => {
              if (char === ' ') return ' ';
              const index = count++;
              const bit = (char.charCodeAt(0) + index) % 2;
              return (
                <span
                  key={charIndex}
                  className={styles.char}
                  style={{ '--c': index } as CSSProperties}
                  data-b0={bit}
                  data-b1={1 - bit}
                >
                  {char}
                </span>
              );
            })}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A paragraph as the entrance types it (aria-hidden: the paragraph also holds the real text):
 * one span per character (--t), each fading in softly at its turn (the CSS module). The text
 * keeps its layout throughout: nothing reflows.
 */
function TypedText({ text }: { text: string }) {
  return (
    <span aria-hidden="true">
      {Array.from(text).map((char, index) => (
        <span key={index} className={styles.typeChar} style={{ '--t': index } as CSSProperties}>
          {char}
        </span>
      ))}
    </span>
  );
}
