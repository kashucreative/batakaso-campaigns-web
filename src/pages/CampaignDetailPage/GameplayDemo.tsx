import { useEffect, useId, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import type { CSSVariables } from '../../lib/cssVars';
import type { ScreenClip } from '../../components/ui/PhoneScreen';
import { cx } from '../../lib/cx';
import styles from './GameplayDemo.module.css';

/**
 * A campaign page's Gameplay (owner's mockup, made for Week Knallers): on the left a slider with
 * three stops (there: guess the price, your result, the ranking) that chooses which of the game's
 * real screens is in front; beside it three phones with those screens (stills from the
 * recording) on a ring that turns as the slider moves; under the slider, "Watch gameplay" plays
 * the recording in the front phone. Only the knob is dragged (owner, 2026-12-28: the whole dial
 * used to take every touch, so scrolling the page over it on a phone moved the knob instead);
 * the bar and the stops' names are tapped; a short hint that sways under the arc, and a pulse on
 * the knob until it is first used, say that it moves. The bar is the Week Knallers game's own price slider (a flat
 * arc with ticks, a fill, the white knob), in each campaign's colours (`--demo-…`,
 * src/components/campaigns/themes); the phones follow the knob all the way, also between the stops. A
 * landscape recording (`wide`) is shown on wide screens instead of phones. A campaign can bring a
 * control of its own in place of the slider (`Control`, from its kit): it gets the stops and the
 * chosen one, and chooses. It can also bring the whole picture of its game, to play with, in
 * place of the phones (`Stage`: then no screens are needed, and without them there is no slider),
 * and something to stand under the copy (`Aside`). A campaign with no recording (an empty
 * `clip.src`) has no "Watch gameplay".
 */
export interface GameplayScreen {
  /** The stop's name, under the slider. */
  label: string;
  /** A still from the game (540 x 960; as wide as the recording for a landscape one). */
  src: string;
}

/** What a campaign's own control (instead of the slider) is given. */
export interface GameplayControlProps {
  /** The stops' names, in the game's order. */
  stops: readonly string[];
  /** The chosen stop: the screen in front. */
  front: number;
  /** Chooses a stop (and stops the recording). */
  choose: (index: number) => void;
}

export interface GameplayDemoProps {
  heading: ReactNode;
  intro: string;
  clip: ScreenClip;
  /** The campaign's title, for the stills' alternative text. */
  title: string;
  /** Three screens, in the game's order. */
  screens: readonly GameplayScreen[];
  /** A landscape recording: wide screens on the ring instead of phones. */
  wide?: boolean;
  /** The campaign's own control, instead of the slider. */
  Control?: ComponentType<GameplayControlProps>;
  /** Something of the campaign's under the copy. */
  Aside?: ComponentType;
  /** The campaign's own picture of the game, instead of the phones. */
  Stage?: ComponentType;
}

/** The bar, as in the game: a flat arc (about 119°) with ticks over it. Its centre, radius and
 * the angles of its ends (degrees, 0 to the right, up positive); the picture is 620 x 250. */
const VB_W = 620;
const VB_H = 250;
const CX = 310;
const CY = 368;
const R = 300;
const FROM = 149.5;
const TO = 30.5;
/** The slider's box (the arc and the stops' names under it) is this high in the picture's units
 * (keep in step with `.slider`'s aspect-ratio in the CSS). */
const SLIDER_H = 315;
/** The short instruction under the arc. */
const SLIDER_HINT = 'Drag to switch screens';
/** Ticks over the bar, as in the game: 21, the long ones on the stops (ends and middle). */
const TICKS = 21;

const angleAt = (t: number) => ((FROM - (FROM - TO) * t) * Math.PI) / 180;
const pointAt = (t: number, r = R) => [CX + r * Math.cos(angleAt(t)), CY - r * Math.sin(angleAt(t))] as const;
const arc = (t0: number, t1: number, r = R) => {
  const [x0, y0] = pointAt(t0, r);
  const [x1, y1] = pointAt(t1, r);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};

/**
 * The phones stand on a ring that turns round an upright axis (owner): one in front, the others
 * behind it to the left and right; the browser sorts them by their real depth, so a phone going
 * to the back passes behind the others instead of jumping under them. In phone widths: the
 * ring's half width and depth, and how far a phone at the side turns toward it (degrees; it
 * follows the ring smoothly, also behind, where it is turned straight again).
 */
const RING_X = 1.1;
const RING_Z = 1.3;
const TURN = 28;

/** The ring's half width for wide screens: they stand further apart, so the ones behind show. */
const RING_X_WIDE = 1.5;

/** A phone's place on the ring at `angle` degrees (0 in front). */
function ringPlace(angle: number, ringX: number): CSSProperties {
  const a = (angle * Math.PI) / 180;
  const x = ringX * Math.sin(a);
  const z = RING_Z * (Math.cos(a) - 1);
  const light = 0.84 + 0.16 * ((Math.cos(a) + 1) / 2);
  return {
    transform: `translate3d(calc(var(--pw) * ${x.toFixed(4)}), 0, calc(var(--pw) * ${z.toFixed(4)})) rotateY(${(Math.sin(a) * TURN).toFixed(2)}deg)`,
    filter: `brightness(${light.toFixed(3)})`,
  };
}

const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

export function GameplayDemo({ heading, intro, clip, title, screens, wide = false, Control, Aside, Stage }: GameplayDemoProps) {
  const stops = screens.length;
  const last = Math.max(1, stops - 1);
  /** Which screen is chosen (and in front): the stop nearest the knob. */
  const [front, setFront] = useState(0);
  /** True while the knob is being dragged. */
  const [dragging, setDragging] = useState(false);
  /** The knob's place, 0 … stops - 1 (between stops while dragged or gliding to a stop). */
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  /** The slider has been used (dragged, tapped or moved with the keys): the knob stops beckoning. */
  const [used, setUsed] = useState(false);
  const draggingRef = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const inputId = useId();

  const place = (value: number) => {
    posRef.current = value;
    setPos(value);
  };

  const choose = (index: number) => {
    setPlaying(false);
    setFront(index);
  };

  /** Where along the bar (0 … stops - 1) a point of the screen is, by its angle on the arc. */
  const along = (clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    const x = ((clientX - box.left) / box.width) * VB_W - CX;
    const y = CY - ((clientY - box.top) / box.height) * VB_H;
    let angle = (Math.atan2(y, x) * 180) / Math.PI;
    if (angle < -90) angle += 360;
    return Math.min(1, Math.max(0, (FROM - angle) / (FROM - TO))) * last;
  };

  const dragTo = (clientX: number, clientY: number) => {
    const next = along(clientX, clientY);
    if (next === null) return;
    place(next);
    // The nearest stop is the chosen one while you drag; the phones follow the knob itself.
    const nearest = Math.round(next);
    if (nearest !== front) choose(nearest);
  };

  const endDrag = () => {
    draggingRef.current = false;
    setDragging(false);
  };

  // Not dragged: the knob (and with it the phones) glides to the chosen stop.
  useEffect(() => {
    if (dragging) return;
    const from = posRef.current;
    const to = front;
    if (from === to) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      place(to);
      return;
    }
    const duration = 380 + 220 * Math.abs(to - from);
    let frame = 0;
    let start = -1;
    const step = (now: number) => {
      if (start < 0) start = now;
      const k = Math.min(1, (now - start) / duration);
      place(mix(from, to, easeOut(k)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [front, dragging]);

  const t = pos / last;
  const [kx, ky] = pointAt(t);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playing) {
      video.currentTime = 0;
      void video.play().catch(() => setPlaying(false));
    } else video.pause();
  }, [playing]);

  // Each phone's angle on the ring, following the knob: the chosen one in front.
  const step = 360 / Math.max(1, stops);
  const places = screens.map((_, index) => {
    let angle = (index - pos) * step;
    angle = ((((angle + 180) % 360) + 360) % 360) - 180;
    return ringPlace(angle, wide ? RING_X_WIDE : RING_X);
  });
  const current = screens[front];

  return (
    <div
      className={cx(styles.demo, wide && styles.wide)}
      style={{ '--shot-aspect': `${clip.width} / ${clip.height}` } as CSSVariables}
    >
      <div className={styles.copy}>
        {heading}
        <p className={styles.intro}>{intro}</p>

        {/* The campaign's own control; or the slider: three stops; drag the knob along the arc,
            or use the keys (a range input). */}
        {Control ? (
          <Control stops={screens.map((screen) => screen.label)} front={front} choose={choose} />
        ) : stops === 0 ? null : (
          <div className={styles.slider}>
            <svg ref={svgRef} className={styles.arc} viewBox={`0 0 ${VB_W} ${VB_H}`} aria-hidden="true">
              <defs>
                <linearGradient id={`${inputId}-fill`} gradientUnits="userSpaceOnUse" x1="0" x2={VB_W} y1="0" y2="0">
                  <stop offset="0" style={{ stopColor: 'var(--demo-fill-1)' }} />
                  <stop offset="1" style={{ stopColor: 'var(--demo-fill-2)' }} />
                </linearGradient>
                <radialGradient id={`${inputId}-knob`} cx="0.38" cy="0.32" r="0.75">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="0.55" stopColor="#f7f5f9" />
                  <stop offset="1" stopColor="#d9d3df" />
                </radialGradient>
              </defs>
              {/* The ticks, the long ones on the stops (lit once the knob has reached them). */}
              {Array.from({ length: TICKS }, (_, index) => {
                const at = index / (TICKS - 1);
                const stop = (at * last) % 1 === 0;
                const [x0, y0] = pointAt(at, R + 26);
                const [x1, y1] = pointAt(at, R + (stop ? 50 : 38));
                return (
                  <line
                    key={index}
                    className={cx(styles.tick, stop && styles.tickStop, stop && at <= t + 0.002 && styles.tickOn)}
                    x1={x0}
                    y1={y0}
                    x2={x1}
                    y2={y1}
                  />
                );
              })}
              <g className={styles.bar}>
                <path className={styles.track} d={arc(0, 1)} />
                <path className={styles.trackShine} d={arc(0, 1, R + 2.5)} />
                <path className={styles.fill} d={arc(0, Math.max(0.001, t))} stroke={`url(#${inputId}-fill)`} />
                <path className={styles.fillShine} d={arc(0, Math.max(0.001, t), R + 2.5)} />
              </g>
              {/* A tap on the bar goes to the nearest stop (a wide, unseen band along it). */}
              <path
                className={styles.hit}
                d={arc(0, 1)}
                onClick={(event) => {
                  const next = along(event.clientX, event.clientY);
                  if (next === null) return;
                  setUsed(true);
                  choose(Math.round(next));
                }}
              />
              <circle className={styles.knob} cx={kx} cy={ky} r="17" fill={`url(#${inputId}-knob)`} />
            </svg>
            {/* The knob's handle: the one thing that is dragged, so the page scrolls freely under a
                finger anywhere else on the dial. */}
            <span
              className={styles.handle}
              data-used={used || undefined}
              style={{ left: `${((kx / VB_W) * 100).toFixed(2)}%`, top: `${((ky / SLIDER_H) * 100).toFixed(2)}%` }}
              aria-hidden="true"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                draggingRef.current = true;
                setDragging(true);
                setUsed(true);
              }}
              onPointerMove={(event) => {
                if (draggingRef.current) dragTo(event.clientX, event.clientY);
              }}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onLostPointerCapture={endDrag}
            />
            <p className={styles.hint}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />
                <circle cx="12" cy="12" r="2.4" />
              </svg>
              {SLIDER_HINT}
            </p>
            {/* The stops' names: click one to choose it too. */}
            {screens.map((screen, index) => (
              <button
                key={screen.label}
                type="button"
                tabIndex={-1}
                className={cx(styles.stopLabel, styles[`at${index}`], index === front && styles.chosen)}
                onClick={() => {
                  setUsed(true);
                  choose(index);
                }}
              >
                {screen.label}
              </button>
            ))}
            <label className="visually-hidden" htmlFor={inputId}>
              Gameplay screen
            </label>
            <input
              id={inputId}
              className={styles.range}
              type="range"
              min={0}
              max={stops - 1}
              step={1}
              value={front}
              aria-valuetext={current?.label}
              onChange={(event) => {
                setUsed(true);
                choose(Number(event.currentTarget.value));
              }}
            />
          </div>
        )}

        {Aside && <Aside />}

        {clip.src && !Stage && (
        <button type="button" className={styles.watch} aria-pressed={playing} onClick={() => setPlaying((on) => !on)}>
          <span className={styles.watchIcon} aria-hidden="true">
            {playing ? (
              <svg viewBox="0 0 24 24">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24">
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            )}
          </span>
          {playing ? 'Stop gameplay' : 'Watch gameplay'}
        </button>
        )}
      </div>

      {/* The campaign's own picture of the game; or the game's real screens on three phones (or
          wide screens), the one in front following the slider. */}
      {Stage ? (
        <div className={styles.stage}>
          <Stage />
        </div>
      ) : (
      <div className={styles.phones}>
        {screens.map((screen, index) => (
          <figure key={screen.label} className={styles.phone} style={places[index]}>
            <span className={styles.island} aria-hidden="true" />
            <div className={styles.screen}>
              {playing && index === front ? (
                <video ref={videoRef} className={styles.media} src={clip.src} poster={clip.poster} muted playsInline onEnded={() => setPlaying(false)} />
              ) : (
                <img className={styles.media} src={screen.src} alt={`${title}: ${screen.label}`} width={clip.width} height={clip.height} loading="lazy" decoding="async" />
              )}
            </div>
          </figure>
        ))}
      </div>
      )}
    </div>
  );
}
