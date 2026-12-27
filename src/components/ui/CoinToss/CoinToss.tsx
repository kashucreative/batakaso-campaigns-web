import { useEffect, useRef, type CSSProperties } from 'react';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { cx } from '../../../lib/cx';
import styles from './CoinToss.module.css';

/**
 * Where the coin's face is in an image: an ellipse, its centre (`x`, `y`) and radii (`rx`,
 * `ry`) as shares of the image's width (`x`, `rx`) and height (`y`, `ry`). `ry` is the coin's
 * true radius; when the coin in the image is turned (seen a little from the side), `rx` is
 * smaller in pixels. Used to un-squash the face onto the spinning coin, to turn the 3D coin to
 * the image's pose, and to line the image up with the 3D coin.
 */
export interface CoinFace {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/** One side of the coin. With `src`, the image is that side; without it, the side is drawn. */
export interface CoinSide {
  /** An image of this side, cropped tight (transparent around the coin). */
  src?: string;
  /** The image's pixel size (with `src`; default square). */
  width?: number;
  height?: number;
  /** Where the face is in the image (with `src`; default: a round face filling it). */
  face?: CoinFace;
}

export interface CoinTossCoin {
  /** The side it lands on. With `src`, that image is shown as it is while the coin rests. */
  front: CoinSide & {
    /** For the drawn front: a white-on-transparent logo, embossed on the gold. */
    logo?: { src: string; width: number; height: number };
  };
  /** The other side (drawn: Batakaso's "B." on the same gold). */
  back?: CoinSide;
}

export interface CoinTossProps {
  coin: CoinTossCoin;
  className?: string;
}

/** The toss starts when the host section's top (the end of the section above) is scrolled up
    past this share of the viewport's height, by the visitor's own downward input. */
const TRIGGER_LINE = 0.85;
/** A scroll counts as the visitor's when it follows their own input this soon (ms). */
const INPUT_WINDOW = 450;
/** Wheel events closer together than this (ms), the same way, are one gesture. */
const GESTURE_GAP = 140;
/** The toss and the assisted scroll, together (ms). */
const DURATION = 2000;
/* The toss's timeline (shares of DURATION): the flight up and down until LAND, a small hop
   until HOP_END, then a settling wobble to the end. */
const LAND = 0.58;
const HOP_END = 0.72;
/** Full turns over the flight (whole, so it lands the way it left). */
const TURNS = 4;
/** The highest the arc may go above the resting place, as a share of the viewport's height
    (lower when the assisted scroll would carry the coin out of the top of the screen). */
const RISE = 0.6;
/** How much larger it gets at the top of the arc (nearer the viewer). */
const GROW = 0.3;
/** The hop after landing, in coin widths. */
const HOP = 0.3;
/** The landing's tilt (degrees) and the wobble it settles from (degrees, turns). */
const LAND_TILT = 26;
const WOBBLE = 10;
const WOBBLE_TURNS = 2.5;
/* The resting image: faded out over the toss's first moment, back in at its end. */
const IMAGE_OUT = 0.02;
const IMAGE_IN = 0.9;
/** Keyframes sampled over the toss. */
const SAMPLES = 100;
/** The edge: stacked discs between the two faces. */
const EDGE_LAYERS = 10;
const EDGE = Array.from({ length: EDGE_LAYERS }, (_, k) => (k + 0.5) / EDGE_LAYERS - 0.5);

const FULL_FACE: CoinFace = { x: 0.5, y: 0.5, rx: 0.5, ry: 0.5 };
const DOWN_KEYS = new Set(['PageDown', 'ArrowDown', 'End', ' ']);

/** The assisted scroll's easing (gentle at both ends). */
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** How far the coin in the image is turned (degrees), from its face's ellipse. */
function turnOf(side: CoinSide): number {
  if (!side.src) return 0;
  const { width = 1, height = 1, face = FULL_FACE } = side;
  const ratio = (face.rx * width) / (face.ry * height);
  return ratio >= 1 ? 0 : (Math.acos(ratio) * 180) / Math.PI;
}

/** The coin at one moment of the toss (progress 0-1), `rise` and `size` in px. */
function poseAt(progress: number, rise: number, size: number, turn: number) {
  let lift = 0;
  let grow = 0;
  let flip = 0;
  let tiltX = 0;
  let tiltY = 0;
  if (progress < LAND) {
    // The flight: a parabola up and down, spinning (a touch slower as it comes down).
    const t = progress / LAND;
    const arc = 4 * t * (1 - t);
    lift = rise * arc;
    grow = GROW * arc;
    flip = 360 * TURNS * (1 - (1 - t) ** 1.3);
  } else if (progress < HOP_END) {
    // The landing: a small hop, tipping over and back onto its wobble.
    const t = (progress - LAND) / (HOP_END - LAND);
    lift = HOP * size * 4 * t * (1 - t);
    flip = 360 * TURNS;
    tiltX = LAND_TILT * Math.sin(Math.PI * t) + WOBBLE * t;
  } else {
    // Settling: a tilt that goes round and dies away, like a coin rattling flat.
    const t = (progress - HOP_END) / (1 - HOP_END);
    const amount = WOBBLE * (1 - t) ** 2;
    const angle = 2 * Math.PI * WOBBLE_TURNS * t;
    flip = 360 * TURNS;
    tiltX = amount * Math.cos(angle);
    tiltY = amount * Math.sin(angle);
  }
  const height = Math.min(1, lift / rise);
  const shown =
    progress < IMAGE_OUT ? 1 - progress / IMAGE_OUT : progress > IMAGE_IN ? (progress - IMAGE_IN) / (1 - IMAGE_IN) : 0;
  return {
    flight: `translate3d(0, ${(-lift).toFixed(2)}px, 0) scale(${(1 + grow).toFixed(4)})`,
    spin: `rotateY(${(tiltY - turn).toFixed(2)}deg) rotateX(${(flip + tiltX).toFixed(2)}deg)`,
    shadow: `scale(${(1 - 0.6 * height).toFixed(4)})`,
    shadowOpacity: +(1 - 0.75 * height).toFixed(3),
    image: +shown.toFixed(3),
  };
}

/**
 * A coin tossed as the visitor scrolls on: a decorative divider at the top of its host section
 * (CSS 3D and the Web Animations API, no WebGL). When the visitor scrolls down (wheel, touch or
 * keys) past the end of the section above (the host section's top crossing TRIGGER_LINE), the
 * coin is tossed up from there, once: it flips over and over on its horizontal axis, grows a
 * little towards the top of its arc, falls back, lands with a small hop and a settling wobble,
 * front up, and rests as the divider (DURATION in all). A soft contact shadow under it shrinks
 * and fades with its height. At the same time the page glides on (its own requestAnimationFrame
 * tween) until the host section's top is at the top of the viewport (less any
 * `scroll-padding-top`), ending with the toss; the toss's height is kept low enough that the
 * coin stays on screen meanwhile.
 *
 * It never fights the visitor: any new input (another wheel gesture, a touch, a key, a click)
 * stops the glide at once (the coin still lands). Wheel events that continue the gesture that
 * started it are held back while the page glides (the only preventDefault), so the two do not
 * pull against each other. Scrolling never locks.
 *
 * Once per pass: scrolled back up above the line, it is armed again (and a toss under way is
 * stopped, the coin resting). Scrolls that are not the visitor's own (anchor jumps, a restored
 * position, a page loaded further down) show it resting. Listeners run only while the coin is
 * within a screen of the viewport (IntersectionObserver). The toss is transforms and opacity
 * only, out of the coin's resting place, so its host must not clip above it.
 *
 * With a front image, the image is shown exactly as it is while the coin rests; the spinning 3D
 * coin wears the same image (its face un-squashed into a circle), turned to the image's pose, so
 * the two meet at the start and end of the toss. Reduced motion and print: the coin resting, no
 * toss and no glide.
 */
export function CoinToss({ coin, className }: CoinTossProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLSpanElement>(null);
  const restRef = useRef<HTMLImageElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const { front, back = {} } = coin;
  const turn = turnOf(front);
  const hasRest = Boolean(front.src);

  useEffect(() => {
    const root = rootRef.current;
    const host = root?.closest('section');
    const flight = flightRef.current;
    const spin = spinRef.current;
    const shadow = shadowRef.current;
    const rest = restRef.current;
    if (reducedMotion || !root || !host || !flight || !spin || !shadow) return;
    if (typeof flight.animate !== 'function') return;

    // 'armed': above the line, ready; 'tossing'; 'resting': below the line.
    let state: 'armed' | 'tossing' | 'resting' = 'resting';
    let animations: Animation[] = [];
    let lastDownInput = -Infinity;
    let lastWheel = -Infinity;
    let lastWheelDir = 0;
    let wheelContinues = false;
    let touching = false;
    let lastTouchY = 0;

    // ---- The assisted scroll -------------------------------------------------------------
    let glideFrame = 0;
    let glideHeld: { to: number; until: number } | null = null; // waiting for a finger to lift
    const stopGlide = () => {
      if (glideFrame) window.cancelAnimationFrame(glideFrame);
      glideFrame = 0;
      glideHeld = null;
      window.removeEventListener('wheel', holdWheel);
    };
    const glide = (to: number, duration: number) => {
      const from = window.scrollY;
      const started = performance.now();
      if (Math.abs(to - from) < 1 || duration < 150) return;
      window.addEventListener('wheel', holdWheel, { passive: false });
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / duration);
        window.scrollTo({ top: from + (to - from) * easeInOut(t), behavior: 'instant' });
        glideFrame = t < 1 ? window.requestAnimationFrame(step) : 0;
        if (!glideFrame) stopGlide();
      };
      glideFrame = window.requestAnimationFrame(step);
    };
    // While gliding: the wheel gesture that started it is held back; a new one stops it.
    function holdWheel(event: WheelEvent) {
      // (onWheel, added first, has already sorted this event: a new gesture has stopped the glide.)
      if (glideFrame && wheelContinues) event.preventDefault();
    }

    // ---- The toss ------------------------------------------------------------------------
    const stopToss = () => {
      for (const animation of animations) animation.cancel();
      animations = [];
      spin.style.visibility = '';
    };
    const toss = () => {
      state = 'tossing';
      const viewportHeight = window.innerHeight;
      const size = root.offsetWidth;
      const box = root.getBoundingClientRect();
      const slotStart = box.top + box.height / 2;
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const maxScroll = document.documentElement.scrollHeight - viewportHeight;
      const to = Math.min(maxScroll, window.scrollY + host.getBoundingClientRect().top - offset);
      const distance = Math.max(0, to - window.scrollY);

      // As high as RISE allows, but low enough to stay on screen while the page glides.
      const margin = (size * (1 + GROW)) / 2 + 8;
      let rise = RISE * viewportHeight;
      for (let i = 1; i < 50; i += 1) {
        const u = i / 50;
        const slot = slotStart - distance * easeInOut(u * LAND);
        rise = Math.min(rise, (slot - margin) / (4 * u * (1 - u)));
      }
      rise = Math.max(rise, size);

      const frames = Array.from({ length: SAMPLES + 1 }, (_, i) => ({ offset: i / SAMPLES, ...poseAt(i / SAMPLES, rise, size, turn) }));
      const timing: KeyframeAnimationOptions = { duration: DURATION, easing: 'linear' };
      stopToss();
      spin.style.visibility = 'visible';
      animations = [
        flight.animate(frames.map(({ offset: o, flight: transform }) => ({ offset: o, transform })), timing),
        spin.animate(frames.map(({ offset: o, spin: transform }) => ({ offset: o, transform })), timing),
        shadow.animate(
          frames.map(({ offset: o, shadow: transform, shadowOpacity: opacity }) => ({ offset: o, transform, opacity })),
          timing,
        ),
      ];
      if (rest) animations.push(rest.animate(frames.map(({ offset: o, image: opacity }) => ({ offset: o, opacity })), timing));
      animations[0]?.addEventListener('finish', () => {
        if (state === 'tossing') state = 'resting';
        stopToss();
      });

      if (touching) glideHeld = { to, until: performance.now() + DURATION };
      else glide(to, DURATION);
    };

    // ---- Watching the line ---------------------------------------------------------------
    let frame = 0;
    const check = () => {
      frame = 0;
      const crossed = host.getBoundingClientRect().top <= TRIGGER_LINE * window.innerHeight;
      if (!crossed) {
        if (state !== 'armed') {
          stopGlide();
          stopToss();
          state = 'armed';
        }
      } else if (state === 'armed') {
        // Crossed going down: a toss if the visitor did it, otherwise just resting.
        if (performance.now() - lastDownInput < INPUT_WINDOW) toss();
        else state = 'resting';
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };

    // ---- The visitor's own input ---------------------------------------------------------
    const onWheel = (event: WheelEvent) => {
      const dir = Math.sign(event.deltaY);
      const sameGesture = event.timeStamp - lastWheel < GESTURE_GAP && dir === lastWheelDir;
      lastWheel = event.timeStamp;
      lastWheelDir = dir;
      wheelContinues = sameGesture;
      if (glideFrame && !sameGesture) stopGlide();
      if (dir > 0) lastDownInput = performance.now();
    };
    const onKey = (event: KeyboardEvent) => {
      if (glideFrame) stopGlide();
      if (DOWN_KEYS.has(event.key) && !(event.key === ' ' && event.shiftKey)) lastDownInput = performance.now();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' && glideFrame) stopGlide();
    };
    const onTouchStart = (event: TouchEvent) => {
      touching = true;
      lastTouchY = event.touches[0]?.clientY ?? 0;
      stopGlide();
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY ?? lastTouchY;
      // The finger moving up scrolls the page down.
      if (y < lastTouchY) lastDownInput = performance.now();
      lastTouchY = y;
    };
    const onTouchEnd = () => {
      touching = false;
      lastDownInput = performance.now(); // a fling may still carry it over the line
      if (glideHeld) {
        const { to, until } = glideHeld;
        glideHeld = null;
        glide(to, Math.max(600, until - performance.now()));
      }
    };

    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) {
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('wheel', onWheel, { passive: true });
        window.addEventListener('keydown', onKey);
        window.addEventListener('pointerdown', onPointer, { passive: true });
        window.addEventListener('touchstart', onTouchStart, { passive: true });
        window.addEventListener('touchmove', onTouchMove, { passive: true });
        window.addEventListener('touchend', onTouchEnd, { passive: true });
        window.addEventListener('touchcancel', onTouchEnd, { passive: true });
      } else {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('wheel', onWheel);
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('touchstart', onTouchStart);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('touchcancel', onTouchEnd);
      }
    };

    // Where it stands now (a page loaded or restored below the line: resting).
    const measure = () => {
      const crossed = host.getBoundingClientRect().top <= TRIGGER_LINE * window.innerHeight;
      if (!crossed) state = 'armed';
      else if (state === 'armed') state = 'resting';
    };

    // Listen only while the coin is within a screen of the viewport.
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'undefined') {
      listen(true);
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          const near = Boolean(entries[entries.length - 1]?.isIntersecting);
          if (near && !listening && state !== 'tossing') measure();
          listen(near || state === 'tossing');
        },
        { rootMargin: '100% 0px' },
      );
      observer.observe(root);
    }
    measure();

    return () => {
      observer?.disconnect();
      listen(false);
      if (frame) window.cancelAnimationFrame(frame);
      stopGlide();
      stopToss();
    };
  }, [reducedMotion, turn]);

  const rootStyle = { '--turn': `${-turn}deg` } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className={cx(styles.toss, hasRest && styles.hasRest, className)}
      style={rootStyle}
      aria-hidden="true"
    >
      <span ref={shadowRef} className={styles.shadow} />
      <div ref={flightRef} className={styles.flight}>
        <div ref={spinRef} className={styles.spin}>
          {EDGE.map((depth) => (
            <span key={depth} className={styles.edge} style={{ '--k': depth } as CSSProperties} />
          ))}
          <CoinSideFace side={front} which="front" />
          <CoinSideFace side={back} which="back" />
        </div>
        {front.src && (
          <img
            ref={restRef}
            className={styles.rest}
            src={front.src}
            width={front.width}
            height={front.height}
            style={restPlacement(front)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        )}
      </div>
    </div>
  );
}

/** The resting image, placed so its face lies over the coin's resting place (in % of it). */
function restPlacement({ width = 1, height = 1, face = FULL_FACE }: CoinSide): CSSProperties {
  const scale = 1 / (2 * face.ry * height); // the place's size per image pixel, as a share
  return {
    width: `${width * scale * 100}%`,
    height: `${height * scale * 100}%`,
    left: `${50 - face.x * width * scale * 100}%`,
    top: `${50 - face.y * height * scale * 100}%`,
  };
}

/** An image's face un-squashed onto the round face (in % of it). */
function discPlacement({ face = FULL_FACE }: CoinSide): CSSProperties {
  return {
    width: `${100 / (2 * face.rx)}%`,
    height: `${100 / (2 * face.ry)}%`,
    left: `${50 - (100 * face.x) / (2 * face.rx)}%`,
    top: `${50 - (100 * face.y) / (2 * face.ry)}%`,
  };
}

function CoinSideFace({ side, which }: { side: CoinTossCoin['front']; which: 'front' | 'back' }) {
  const sideClass = which === 'front' ? styles.front : styles.back;
  if (side.src) {
    return (
      <span className={cx(styles.face, sideClass)}>
        <img
          className={styles.disc}
          src={side.src}
          style={discPlacement(side)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </span>
    );
  }
  if (which === 'back') {
    // Batakaso's mark: a "B." in raised gold, its full stop the mint dot.
    return (
      <span className={cx(styles.face, sideClass, styles.drawn)}>
        <span className={styles.mark}>
          B<span className={styles.dot} />
        </span>
      </span>
    );
  }
  const logo = side.logo;
  return (
    <span className={cx(styles.face, sideClass, styles.drawn)}>
      {logo && (
        <span
          className={styles.logo}
          style={
            {
              '--logo': `url("${logo.src}")`,
              aspectRatio: `${logo.width} / ${logo.height}`,
            } as CSSProperties
          }
        />
      )}
    </span>
  );
}
