import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
} from 'react';
import { Button } from '../../components/ui/Button';
import { ArrowRightIcon } from '../../components/ui/icons/ArrowRightIcon';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { campaignsPage, type Campaign } from '../../content/campaigns';
import { bookingHref } from '../../content/contact';
import type { CSSVariables } from '../../lib/cssVars';
import { CampaignTile } from '../../components/campaigns/CampaignTile';
import {
  cameraForTile,
  corridorGeometry,
  lightDelay,
  lightsOnAt,
  screenDelay,
  screensOnAt,
  type CorridorGeometry,
} from './geometry';
import { forgetEntry, rememberEntry } from '../../components/campaigns/EnterVeil';
import { firstScreen, firstScreenColours, themeFor, type FirstScreenColours } from '../../components/campaigns/themes';
import { HallEntrance, PORTAL_CLEAR } from './HallEntrance';
import styles from './DepthGallery.module.css';

export interface DepthGalleryProps {
  campaigns: readonly Campaign[];
  titleId: string;
}

/**
 * The click's "enter the tile" (owner): the camera flies to the tile, which turns to face the
 * viewer and comes at them until it fills the screen; then on through it, into the campaign
 * page's background (without its banner), which takes the whole screen; then the navigation (ms).
 */
const FLIGHT_MS = 1150;
/** The share of the flight spent coming to the tile; the rest goes through it. */
const ARRIVE_SHARE = 0.72;
/**
 * A navigation that has not left the page by then (the visitor pressed Stop or Esc, or the
 * network stalls for good) gives the gallery back: the veil lifts and scrolling works again (ms).
 */
const NAVIGATION_STALL_MS = 6000;
/** Past this share of the journey the end card ("Your game next?") is shown and clickable. */
const END_AT = 0.93;
/** The door at the end opens over this part of the journey. */
const DOOR_OPENS: readonly [number, number] = [0.8, 0.93];
/** After the last screen has come on, the lights-on entrance is over (ms). */
const INTRO_TAIL_MS = 1100;
/** The hall: a screen comes on this long after its own light, when the camera's approach lit it (ms). */
const SENSOR_SCREEN_MS = 320;
/** The hall: walking back, a light goes out this far (world px) before the point it came on at. */
const SENSOR_SLACK = 24;

const easeInCubic = (t: number) => t * t * t;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** An element centred on the world's origin, `width` x `height`, then placed by `transform`. */
function place(width: number, height: number, transform: string): CSSProperties {
  return { width, height, marginLeft: -width / 2, marginTop: -height / 2, transform };
}

interface Flight {
  start: number;
  fromCamera: number;
  /** The tile flown into: its place and turn in the world. */
  x: number;
  y: number;
  depth: number;
  rotate: number;
  /** How close the tile comes to fill the screen, then how far the camera goes on through it. */
  fillZ: number;
  throughZ: number;
  href: string;
  /** The colours of the campaign page's first screen: the flight ends on it, and the page starts as it. */
  backdrop: FirstScreenColours;
  /** The navigation has been started (once per flight). */
  navigated?: boolean;
}

/** The delay of a light at `depth` in the lights-on entrance, as the custom property the CSS reads. */
function lightVars(geometry: CorridorGeometry, depth: number): CSSVariables {
  return { '--on': `${lightDelay(geometry, depth)}ms` };
}

/**
 * The /campaigns gallery: a dark hall seen from its centre. A tall scroll track holds a
 * sticky stage; scrolling moves the camera forward down the corridor (one rAF-throttled scroll
 * handler writes the world's translateZ), past the screens on both sides, to a door that opens
 * on the end card. It starts dark: the lights come on from near to far (owner). See geometry.ts
 * for the numbers and the README for the whole picture.
 */
export function DepthGallery({ campaigns, titleId }: DepthGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const doorRef = useRef<HTMLSpanElement>(null);
  /** A screen with its stand, its light and its reflection: one flat unit, faded as one. */
  const unitRefs = useRef<(HTMLLIElement | null)[]>([]);
  const tileRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [geometry, setGeometry] = useState<CorridorGeometry | null>(null);
  const [active, setActive] = useState(-1);
  /** The lights-on entrance: running from the first geometry, then done for good (resizes too). */
  const [intro, setIntro] = useState<'run' | 'done'>('run');

  /** The one cached measure: the track's top in the document (updated on resize). */
  const trackTopRef = useRef(0);
  /** The hall's sensor lights: whether the entrance has played. */
  const enteredRef = useRef(false);
  const flightRef = useRef<Flight | null>(null);

  // The stage's size sets the corridor (it is 100lvh, so it does not change as a phone's
  // address bar comes and goes).
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let width = 0;
    let height = 0;
    const measure = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      // A hidden stage (print, a hidden frame) has no size: keep the corridor it had.
      if (w < 1 || h < 1) return;
      if (Math.abs(w - width) < 1 && Math.abs(h - height) < 1) return;
      width = w;
      height = h;
      setGeometry(corridorGeometry(w, h, campaigns.length));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [campaigns.length]);

  // The entrance ends a moment after the farthest light is on. A resize during it ends it at
  // once: the lights are rebuilt then, and must not all switch on again.
  const firstGeometryRef = useRef<CorridorGeometry | null>(null);
  useEffect(() => {
    if (!geometry) return;
    if (firstGeometryRef.current && firstGeometryRef.current !== geometry) {
      setIntro('done');
      return;
    }
    firstGeometryRef.current = geometry;
    const lastOn = Math.max(lightsOnAt(geometry), screensOnAt(geometry));
    const timer = window.setTimeout(() => setIntro('done'), lastOn + INTRO_TAIL_MS);
    return () => window.clearTimeout(timer);
  }, [geometry]);

  // The camera: scroll -> depth, once per frame.
  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const world = worldRef.current;
    if (!geometry || !track || !stage || !world) return;
    const { travel, scrollLength, perspective, viewDepth, tiles, length } = geometry;
    // The hall is open: its door stands alone in the dark, and shows only as the camera nears.
    let doorOpacity = -1;
    // The top edge of the welcome sign over the hall's door, from eye level. As the camera goes
    // in, the sign rises on screen until it reaches `endTop`; from there the camera rises with
    // it (the world moves down), so the sign stays there and the door grows down the screen.
    const signY = geometry.floorY - geometry.doorLift - geometry.doorHeight - geometry.doorRise;

    // The hall's lights work like motion sensors (owner): what is within range of the camera is
    // on; the rest comes on as the camera nears and goes out again when it walks back. `data-on`
    // says how a light came on: in the entrance (near to far, by its own delay), by the camera's
    // approach (at once), or instantly (the corridor was rebuilt by a resize: nothing strikes
    // again). Each sensor has the camera position that switches it on: its depth less how far
    // it sees. Going back, it switches off a little earlier than it came on, so it cannot
    // flicker at the threshold.
    const sensors = Array.from(world.querySelectorAll<HTMLElement>('[data-sensor]'), (element) => ({
      element,
      at: Number(element.dataset.sensor) - (element.tagName === 'LI' ? geometry.screenRange : geometry.sensorRange),
    })).sort((a, b) => a.at - b.at);
    let sensorsOn = 0;
    let lighting: 'intro' | 'sensor' | 'instant' = enteredRef.current ? 'instant' : 'intro';
    enteredRef.current = true;
    const light = (camera: number) => {
      while (sensorsOn < sensors.length) {
        const sensor = sensors[sensorsOn];
        if (!sensor || sensor.at >= camera) break;
        sensorsOn += 1;
        const { element } = sensor;
        if (element.dataset.on) continue;
        if (lighting === 'sensor') {
          element.style.setProperty('--on', '0ms');
          element.style.setProperty('--screen-on', `${SENSOR_SCREEN_MS}ms`);
        }
        element.dataset.on = lighting;
      }
      while (sensorsOn > 0) {
        const sensor = sensors[sensorsOn - 1];
        if (!sensor || sensor.at - SENSOR_SLACK < camera) break;
        sensorsOn -= 1;
        delete sensor.element.dataset.on;
      }
    };

    const opacities = tiles.map(() => -1);
    let doorOpen = -1;
    let lastActive = -2;
    let ended: boolean | null = null;
    let frame = 0;
    let stall = 0;

    const measure = () => {
      trackTopRef.current = track.getBoundingClientRect().top + window.scrollY;
    };

    const apply = (camera: number, shiftX: number) => {
      const rise = Math.min(
        geometry.endShift,
        Math.max(0, -signY - ((geometry.height / 2 - geometry.endTop) * (perspective + length - camera)) / perspective),
      );
      world.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${rise.toFixed(1)}px, ${camera.toFixed(1)}px)`;
      const progress = travel > 0 ? camera / travel : 0;
      light(camera);
      const p = progress.toFixed(4);
      topRef.current?.style.setProperty('--p', p);
      bottomRef.current?.style.setProperty('--p', p);

      let nearest = -1;
      let nearestDistance = Infinity;
      tiles.forEach((tile, index) => {
        // How far in front of the stage plane the tile is now.
        const relative = tile.depth - camera;
        // Fade out as it passes the camera (it is leaving by the side by then); a little haze far away.
        const near = clamp01((relative + perspective * 0.5) / (perspective * 0.42));
        const far = 1 - 0.55 * clamp01((relative - perspective * 2.4) / (perspective * 2.4));
        const opacity = Math.round(near * far * 100) / 100;
        const unit = unitRefs.current[index];
        if (unit && opacity !== opacities[index]) {
          opacities[index] = opacity;
          unit.style.opacity = String(opacity);
          const link = tileRefs.current[index];
          if (link) link.style.pointerEvents = opacity < 0.15 ? 'none' : '';
        }
        const distance = Math.abs(relative - viewDepth);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = index;
        }
      });
      // The screens stand in pairs, both in view together: the pair plays, not one of them.
      const playing = nearestDistance < perspective * 0.8 ? Math.floor(nearest / 2) : -1;
      if (playing !== lastActive) {
        lastActive = playing;
        setActive(playing);
      }
      const open = Math.round(clamp01((progress - DOOR_OPENS[0]) / (DOOR_OPENS[1] - DOOR_OPENS[0])) * 100) / 100;
      if (open !== doorOpen) {
        doorOpen = open;
        doorRef.current?.style.setProperty('--open', String(open));
      }
      // Neon carries: the door and its sign are lit from two perspectives away (owner's
      // reference: there with the far pair of screens), and dark from three.
      const shown = Math.round((1 - clamp01((length - camera - perspective * 2) / perspective)) * 50) / 50;
      if (shown !== doorOpacity) {
        doorOpacity = shown;
        if (doorRef.current) doorRef.current.style.opacity = String(shown);
      }
      const isEnd = progress >= END_AT;
      if (isEnd !== ended) {
        ended = isEnd;
        stage.dataset.end = String(isEnd);
      }
    };

    const fromScroll = () => {
      const progress = clamp01((window.scrollY - trackTopRef.current) / scrollLength);
      apply(progress * travel, 0);
    };

    // Out of a flight that led nowhere (the load was stopped or stalled), or back through the
    // browser's cache: no flight, no veil, and the screens that were faded out by hand are set
    // again by the next frame.
    const recover = () => {
      flightRef.current = null;
      delete stage.dataset.flying;
      unitRefs.current.forEach((element) => element?.style.removeProperty('transition'));
      opacities.fill(-1);
      measure();
      schedule();
    };

    const tick = (now: number) => {
      frame = 0;
      const flight = flightRef.current;
      if (!flight) {
        fromScroll();
        return;
      }
      // Landed and on its way: scrolling must not start the navigation again (or move the view).
      if (flight.navigated) return;
      const t = clamp01((now - flight.start) / FLIGHT_MS);
      // Coming to the tile: it turns to face the viewer and moves to the screen's centre while
      // the camera closes in, until it fills the screen. Then on through it.
      const arrive = easeInOutCubic(clamp01(t / ARRIVE_SHARE));
      const through = easeInCubic(clamp01((t - ARRIVE_SHARE) / (1 - ARRIVE_SHARE)));
      const z = mix(0, flight.fillZ, arrive) + (flight.throughZ - flight.fillZ) * through;
      // translateZ(z) rotateY(-turn) translate(-tile): at the end the tile's own placement is
      // undone, so it faces the viewer at the screen's centre, z in front of the stage plane.
      world.style.transform =
        `translateZ(${z.toFixed(1)}px) rotateY(${(-flight.rotate * arrive).toFixed(2)}deg) ` +
        `translate3d(${(-flight.x * arrive).toFixed(1)}px, ${(-flight.y * arrive).toFixed(1)}px, ` +
        `${mix(flight.fromCamera, flight.depth, arrive).toFixed(1)}px)`;
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      flight.navigated = true;
      rememberEntry(flight.href, flight.backdrop);
      window.location.assign(flight.href);
      stall = window.setTimeout(recover, NAVIGATION_STALL_MS);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onResize = () => {
      measure();
      schedule();
    };

    // Back from the detail page through the browser's cache: no flight, no veil.
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      window.clearTimeout(stall);
      forgetEntry();
      recover();
    };

    measure();
    fromScroll();
    // From here on, a light that comes on does so because the camera came near.
    lighting = 'sensor';
    // The corridor was rebuilt (a resize) while a navigation was under way: the wait for it
    // starts again, so a load that never comes still gives the gallery back.
    if (flightRef.current?.navigated) stall = window.setTimeout(recover, NAVIGATION_STALL_MS);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pageshow', onPageShow);
    // Fonts and the footer can move the track after the first measure.
    const settle = window.setTimeout(onResize, 600);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pageshow', onPageShow);
      window.clearTimeout(settle);
      window.clearTimeout(stall);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [geometry]);

  /** Scroll so the camera holds `camera`: smooth (this mode is never used under reduced motion). */
  const scrollToCamera = useCallback(
    (camera: number) => {
      if (!geometry) return;
      const top = trackTopRef.current + (camera / geometry.travel) * geometry.scrollLength;
      requestAnimationFrame(() => window.scrollTo({ top, behavior: 'smooth' }));
    },
    [geometry],
  );

  const onTileFocus = (event: FocusEvent<HTMLAnchorElement>) => {
    if (!geometry || !event.currentTarget.matches(':focus-visible')) return;
    scrollToCamera(cameraForTile(geometry, Number(event.currentTarget.dataset.index)));
  };

  const onEndFocus = (event: FocusEvent<HTMLElement>) => {
    if (!geometry || !(event.target as HTMLElement).matches(':focus-visible')) return;
    scrollToCamera(geometry.travel);
  };

  const onTileClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    // Already flying (a second Enter on the focused tile): no native navigation cutting it short.
    if (flightRef.current) {
      event.preventDefault();
      return;
    }
    const stage = stageRef.current;
    const world = worldRef.current;
    const index = Number(event.currentTarget.dataset.index);
    const tile = geometry?.tiles[index];
    const campaign = campaigns[index];
    if (!geometry || !stage || !world || !tile || !campaign) return;
    event.preventDefault();
    const current = new DOMMatrixReadOnly(getComputedStyle(world).transform);
    // The screen ends as the campaign page's background without its banner (owner): the veil
    // takes the campaign's theme.
    if (veilRef.current) veilRef.current.className = `${styles.veil} ${firstScreen} ${themeFor(campaign.slug)}`;
    stage.dataset.flying = 'true';
    // The other screens step back into the dark.
    unitRefs.current.forEach((element, other) => {
      if (!element || other === index) return;
      element.style.transition = 'opacity 450ms ease-out';
      element.style.opacity = '0';
    });
    // Close enough to fill the screen (a little more than covering it), then on to just short of
    // the camera.
    const { perspective, width, height, tileWidth, tileHeight } = geometry;
    const cover = Math.max(width / tileWidth, height / tileHeight) * 1.04;
    flightRef.current = {
      start: performance.now(),
      fromCamera: current.m43,
      x: tile.x,
      y: tile.y,
      depth: tile.depth,
      rotate: tile.rotate,
      fillZ: perspective - perspective / Math.max(cover, 1.05),
      throughZ: perspective * 0.92,
      backdrop: firstScreenColours(campaign.slug),
      href: event.currentTarget.href,
    };
    window.dispatchEvent(new Event('scroll'));
  };

  const g = geometry;
  const trackStyle: CSSProperties | undefined = g ? { height: g.scrollLength + g.height } : undefined;
  const stageVars: CSSVariables | undefined = g
    ? {
        '--perspective': `${g.perspective}px`,
        '--end-y': `${g.endY}px`,
        // The end card keeps inside the clear way through the open doors.
        '--end-w': `${Math.round(g.doorEndWidth * PORTAL_CLEAR) - 8}px`,
        '--lights-on': `${lightsOnAt(g)}ms`,
        '--hint-on': `${Math.max(lightsOnAt(g), screensOnAt(g)) + 400}ms`,
      }
    : undefined;
  const corridorHeight = g ? g.floorY - g.ceilingY : 0;

  return (
    <div ref={trackRef} className={styles.track} style={trackStyle}>
      <div
        ref={stageRef}
        className={styles.stage}
        style={stageVars}
        data-narrow={g?.narrow}
        data-intro={g ? intro : 'wait'}
      >
        {/* First in the DOM (header, then title, then the tiles); drawn above the world. */}
        <div ref={topRef} className={styles.top}>
          <SiteHeader current="/campaigns" className={styles.header} />
          <h1 id={titleId} className={styles.title}>
            {campaignsPage.title}
            <span className={styles.dot} aria-hidden="true" />
          </h1>
        </div>

        <div className={styles.backdrop} aria-hidden="true">
          <span className={styles.above} />
          <span className={styles.floor} />
        </div>

        <div className={styles.viewport}>
          <div ref={worldRef} className={styles.world}>
            {g && (
              <>
                <div className={styles.decor} aria-hidden="true">
                  {/* The ceiling spots down the middle, each with its beam and its pool on the floor. */}
                  {g.lights.map((depth) => {
                    const beamWidth = Math.round(g.width * (g.narrow ? 0.6 : 0.3));
                    const beamHeight = Math.round(-g.ceilingY * 0.86);
                    return (
                      <span
                        key={`s${depth}`}
                        className={styles.spot}
                        data-sensor={depth}
                        style={{
                          ...place(beamWidth, beamHeight, `translate3d(0, ${g.ceilingY + beamHeight / 2}px, ${-depth}px)`),
                          ...lightVars(g, depth),
                        }}
                      />
                    );
                  })}
                  {g.lights.map((depth) => (
                    <span
                      key={`p${depth}`}
                      className={styles.pool}
                      data-sensor={depth}
                      style={{
                        ...place(
                          Math.round(g.width * (g.narrow ? 0.5 : 0.26)),
                          Math.round(g.gap * 0.42),
                          `translate3d(0, ${g.floorY}px, ${-depth}px) rotateX(90deg)`,
                        ),
                        ...lightVars(g, depth),
                      }}
                    />
                  ))}
                  {/* The dashed line down the middle of the floor. */}
                  {g.rings.map((depth) => (
                    <span
                      key={`d${depth}`}
                      className={styles.dash}
                      data-sensor={depth}
                      style={{
                        ...place(
                          Math.round(g.width * (g.narrow ? 0.07 : 0.026)),
                          Math.round(g.gap * 0.022),
                          `translate3d(0, ${g.floorY}px, ${-depth}px) rotateX(90deg)`,
                        ),
                        ...lightVars(g, depth),
                      }}
                    />
                  ))}
                  <span
                    className={styles.endWall}
                    style={{
                      ...place(
                        Math.round(g.width * 2.4),
                        Math.round(corridorHeight * 2),
                        `translate3d(0, ${g.floorY - corridorHeight}px, ${-g.length}px)`,
                      ),
                      ...lightVars(g, g.length),
                    }}
                  >
                    <HallEntrance
                      width={g.doorWidth}
                      height={g.doorHeight}
                      lift={g.doorLift}
                      rise={g.doorRise}
                      entranceRef={doorRef}
                    />
                  </span>
                </div>

                <ul className={styles.tiles} role="list" aria-labelledby={titleId}>
                  {g.tiles.map((tile, index) => {
                    const campaign = campaigns[index];
                    if (!campaign) return null;
                    return (
                      <li
                        key={campaign.slug}
                        ref={(element) => {
                          unitRefs.current[index] = element;
                        }}
                        className={styles.unit}
                        data-sensor={tile.depth}
                        style={{
                          ...place(g.tileWidth, g.tileHeight, `translate3d(${tile.x}px, ${tile.y}px, ${-tile.depth}px) rotateY(${tile.rotate}deg)`),
                          ...lightVars(g, tile.depth),
                          '--screen-on': `${screenDelay(g, index)}ms`,
                          '--stand': `${g.standHeight}px`,
                          '--headroom': `${Math.round(g.tileHeight * 0.36)}px`,
                          '--glow': campaign.colours.from,
                          '--glow-2': campaign.colours.to,
                        } as CSSVariables}
                      >
                        {/* What the screen stands on, and its colours in the glossy floor. */}
                        <span className={styles.reflection} aria-hidden="true" />
                        <span className={styles.stand} aria-hidden="true" />
                        <CampaignTile
                          ref={(element) => {
                            tileRefs.current[index] = element;
                          }}
                          campaign={campaign}
                          variant="depth"
                          index={index}
                          live={active === Math.floor(index / 2)}
                          onFocus={onTileFocus}
                          onClick={onTileClick}
                        />
                        {/* Its own spotlight. */}
                        <span className={styles.beam} aria-hidden="true" />
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>
        </div>

        {/* At the end the scene goes soft and dark behind the card (owner). */}
        <div className={styles.endBlur} aria-hidden="true" />

        <div ref={bottomRef} className={styles.bottom}>
          <p className={styles.hint} aria-hidden="true">
            <span className={styles.hintText}>{campaignsPage.hint}</span>
            <span className={styles.hintRing}>
              <svg viewBox="0 0 20 20" width="24" height="24" fill="none">
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </p>
          <div className={styles.end} onFocus={onEndFocus}>
            <h2 className={styles.endTitle}>{campaignsPage.end.title}</h2>
            <p className={styles.endText}>{campaignsPage.end.text}</p>
            <Button href={bookingHref} size="lg" icon={<ArrowRightIcon />}>
              Book a meeting
            </Button>
          </div>
        </div>

        <div ref={veilRef} className={styles.veil} aria-hidden="true" />
      </div>
    </div>
  );
}
