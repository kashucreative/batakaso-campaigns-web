import { useEffect, useId, useRef, useState } from 'react';
import beach from '../../../assets/summer/summer-beach.webp';
import sand from '../../../assets/summer/summer-sand.webp';
import stepBasket from '../../../assets/summer/summer-step-basket.webp';
import stepReceipt from '../../../assets/summer/summer-step-receipt.webp';
import stepTickets from '../../../assets/summer/summer-step-tickets.webp';
import winStill from '../../../assets/use-cases/summer-pick-n-win-win.webp';
import basket from '../../../assets/vdt/basket.webp';
import { PhoneScreen } from '../../../components/ui/PhoneScreen';
import { findCampaign } from '../../../content/campaigns';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { cx } from '../../../lib/cx';
import type { CSSVariables } from '../../../lib/cssVars';
import type { GameplayControlProps } from '../GameplayDemo';
import { Arrow, DrawnSketch, Ink, LEFT_PAGE, RIGHT_PAGE, Word, circle, phone, roundRect, star } from './DrawnSketch';
import styles from './kits.module.css';
import type { CampaignKit } from './types';
import { ScannerIcon } from './vdt';

/*
 * Summer Pick'n Win's props (Van den Tweel Supermarket's summer game). The owner's mock-ups of
 * 2026-12-26 for three of its sections:
 *  - the first screen: the game's beach, with the game's recording in a phone over the sand and
 *    the pictures of its three steps;
 *  - 01: the same beach's sand from above, and on it things from the game and from a day at the
 *    beach (the mock-up as a reference for the idea; the things are our own, drawn here);
 *  - 03: the game itself in small: three of the store's baskets under a cloth to pick from, a
 *    shuffle, a prize that differs every round, and the game's three steps.
 * The words on the tickets and the receipt are the game's own (Dutch, from the recording).
 * TODO(owner): the beach, the sand and the three step pictures are cut from the mock-ups (about
 * 1700 px wide): the originals, larger, to replace them. The things on the sand are drawn;
 * photographs of real ones would sit better on the photo's sand.
 */

/** The campaign itself, for its recording in the first screen's phone. */
const OWN = findCampaign('summer-pick-n-win');

/**
 * The first screen's picture: the beach, a wash of white under the copy, and the game in a
 * phone floating over the sand (decorative; the page hides it from assistive technology).
 */
function Backdrop() {
  return (
    <div className={styles.sBeach}>
      <img className={styles.sBeachArt} src={beach} alt="" width={1672} height={941} decoding="async" />
      <span className={styles.sBeachWash} />
      {OWN && (
        <div className={styles.sBeachPhone}>
          <span className={styles.sBeachShadow} />
          <div className={styles.sBeachFloat}>
            <div className={styles.sBeachTilt}>
              <PhoneScreen clip={OWN.clip} className={styles.sBeachScreen} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** A basket, 70 wide, its rim's left end at (x, y), with its handle. */
const basketAt = (x: number, y: number) => `M${x} ${y}h70l-9 46h-52zM${x + 12} ${y}C${x + 15} ${y - 32} ${x + 55} ${y - 32} ${x + 58} ${y}`;

const at = (index: number) => ({ '--i': index }) as CSSVariables;

/** A pair of flip-flops from above: yellow soles, the supermarket's purple straps. */
function FlipFlops() {
  const sole = 'M50 6C80 6 94 34 92 72C90 106 86 122 86 152C86 194 76 226 50 226C24 226 14 194 14 152C14 122 10 106 8 72C6 34 20 6 50 6Z';
  const strap = 'M17 126C22 98 38 72 50 60C62 72 78 98 83 126';
  const one = (
    <>
      <path d={sole} fill="#4d1578" transform="translate(-3 4)" />
      <path d={sole} fill="url(#s-sole)" />
      <path d={sole} fill="none" stroke="#fff3b0" strokeOpacity="0.6" strokeWidth="2" transform="translate(50 116) scale(0.9) translate(-50 -116)" />
      <path d={strap} fill="none" stroke="#3a0f5c" strokeOpacity="0.35" strokeWidth="11" strokeLinecap="round" transform="translate(-3 4)" />
      <path d={strap} fill="none" stroke="#7a2bbd" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <path d={strap} fill="none" stroke="#b77be6" strokeWidth="2.5" strokeLinecap="round" transform="translate(0 -2)" />
      <circle cx="50" cy="60" r="6" fill="#5a1a94" />
    </>
  );
  return (
    <svg viewBox="-8 0 216 250" focusable="false">
      <defs>
        <linearGradient id="s-sole" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe25a" />
          <stop offset="1" stopColor="#f5b417" />
        </linearGradient>
      </defs>
      <g>{one}</g>
      <g transform="translate(100 18) rotate(7 50 116)">{one}</g>
    </svg>
  );
}

/** A starfish: five round arms, their path through each tip. */
const STAR_ARMS = Array.from({ length: 5 }, (_, arm) => {
  const point = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${(60 + r * Math.cos(rad)).toFixed(1)} ${(60 + r * Math.sin(rad)).toFixed(1)}`;
  };
  const tip = -90 + arm * 72;
  return { tip, d: `${arm === 0 ? `M${point(tip - 36, 20)}` : ''}Q${point(tip, 74)} ${point(tip + 36, 20)}`, dots: [26, 36, 46].map((r) => point(tip, r)) };
});

function Starfish() {
  return (
    <svg viewBox="0 0 120 120" focusable="false">
      <defs>
        <radialGradient id="s-star" cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor="#ffb07a" />
          <stop offset="1" stopColor="#ea6a35" />
        </radialGradient>
      </defs>
      <path d={`${STAR_ARMS.map((arm) => arm.d).join('')}Z`} fill="url(#s-star)" stroke="#d2552a" strokeWidth="1.5" strokeLinejoin="round" />
      {STAR_ARMS.flatMap((arm) =>
        arm.dots.map((dot, index) => {
          const [cx, cy] = dot.split(' ');
          return <circle key={`${arm.tip}-${index}`} cx={cx} cy={cy} r={2.4 - index * 0.5} fill="#ffd9b8" />;
        }),
      )}
      <circle cx="60" cy="60" r="3.2" fill="#ffd9b8" />
    </svg>
  );
}

/** A scallop shell: a fan with its ribs. */
function Shell() {
  return (
    <svg viewBox="0 0 100 96" focusable="false">
      <defs>
        <linearGradient id="s-shell" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff3e6" />
          <stop offset="1" stopColor="#f3b79c" />
        </linearGradient>
      </defs>
      <path d="M50 92C20 82 4 54 10 32C16 12 34 4 50 4C66 4 84 12 90 32C96 54 80 82 50 92Z" fill="url(#s-shell)" stroke="#d9957c" strokeWidth="1.5" />
      <path d="M50 90L50 6M50 90L30 10M50 90L70 10M50 90L15 24M50 90L85 24M50 90L8 46M50 90L92 46" fill="none" stroke="#d9957c" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M40 88h20v6H40z" fill="#eaa98e" />
    </svg>
  );
}

/** The receipt's code to scan: a made-up pattern (it reads as nothing), with a code's three corners. */
const CODE = (() => {
  const cells: string[] = [];
  let seed = 41;
  const corner = (x: number, y: number): readonly [number, number] | null =>
    x < 8 && y < 8 ? [0, 0] : x > 12 && y < 8 ? [14, 0] : x < 8 && y > 12 ? [0, 14] : null;
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      const origin = corner(x, y);
      let on: boolean;
      if (origin) {
        const [dx, dy] = [x - origin[0], y - origin[1]];
        const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        on = dx < 7 && dy < 7 && ring !== 2;
      } else {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        on = seed / 2147483648 > 0.52;
      }
      if (on) cells.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  return cells.join('');
})();

/**
 * 01's scene: the beach's sand from above, and on it flip-flops, a starfish and shells, the
 * game on a phone, a receipt to scan, and the tickets it wins. Everything is placed and sized
 * in hundredths of the picture's width (kits.module.css). Decorative.
 */
function Scene() {
  return (
    <div className={styles.sSand}>
      <div className={styles.sSandStage}>
        <img className={styles.sSandArt} src={sand} alt="" width={1833} height={826} loading="lazy" decoding="async" />
        <div className={cx(styles.sOn, styles.sFlops)} style={at(0)}>
          <FlipFlops />
        </div>
        <div className={cx(styles.sOn, styles.sStar)} style={at(1)}>
          <Starfish />
        </div>
        {/* A ticket won in a basket, and under it the card for the final draw. */}
        <div className={cx(styles.sOn, styles.sLot)} style={at(2)}>
          <div className={styles.sLotFace}>
            <b>+5</b>
            <small>loten</small>
          </div>
        </div>
        <div className={cx(styles.sOn, styles.sPass)} style={at(3)}>
          <div className={styles.ticket}>
            <div className={styles.ticketMain}>
              <small>Instapkaart</small>
              <b>Jouw loten voor de eindtrekking</b>
              <i className={styles.ticketCode} />
            </div>
            <div className={styles.ticketStub}>
              <b>6</b>
              <small>Totaal aantal loten</small>
            </div>
          </div>
        </div>
        <div className={cx(styles.sOn, styles.sSandPhone)} style={at(4)}>
          <img src={winStill} alt="" width={540} height={960} loading="lazy" decoding="async" />
        </div>
        <div className={cx(styles.sOn, styles.sReceipt)} style={at(5)}>
          <div className={styles.sReceiptPaper}>
            <b>Van den Tweel</b>
            <small>Supermarket</small>
            <p>
              <span>Boodschappen</span>
              <span>XCG 76,50</span>
            </p>
            <p>
              <span>Jouw loten</span>
              <span>+1 lot</span>
            </p>
            <svg viewBox="-1 -1 23 23" focusable="false">
              <path d={CODE} />
            </svg>
            <em>Scan en speel</em>
          </div>
        </div>
        <div className={cx(styles.sOn, styles.sShellA)} style={at(6)}>
          <Shell />
        </div>
        <div className={cx(styles.sOn, styles.sShellB)} style={at(7)}>
          <Shell />
        </div>
      </div>
      <span className={styles.sSandWash} />
    </div>
  );
}

/** The shuffle's sign: two lines crossing, an arrow on each. */
function ShuffleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path stroke="#f5b417" d="M3 7h3.5c5.5 0 6 10 11.5 10H21M18 14l3 3-3 3" />
      <path stroke="#7a12b3" d="M3 17h3.5c1.8 0 3-1.2 4-2.8M13.5 9.5C14.5 8 15.8 7 18 7h3M18 4l3 3-3 3" />
    </svg>
  );
}

const BASKETS = ['left', 'middle', 'right'] as const;
const NONE: readonly boolean[] = [false, false, false];
const MIDDLE: readonly boolean[] = [false, true, false];
const HOME: readonly number[] = [0, 1, 2];

/**
 * What a basket can hide: extra tickets for the final draw. Three of them, drawn again for
 * every round. TODO(owner): made-up values (the recording shows "+5"); the game's real prizes.
 */
const PRIZES = [1, 2, 3, 5, 10] as const;
const drawPrizes = (): readonly number[] =>
  PRIZES.map((value) => ({ value, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .slice(0, BASKETS.length)
    .map((entry) => entry.value);

/** The shuffle: the cloths go back on, then the baskets change places a few times. */
const WRAP_MS = 380;
const SWAP_MS = 400;
const SWAPS = 5;
/** Pairs of places that can change with each other. */
const PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [0, 2],
];

/** A little four-pointed star at (x, y). */
const spark = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

/** The cloth over a basket: the night's purple, gold stars and a question mark. */
function Wrap() {
  const id = useId();
  return (
    <svg className={styles.sWrap} viewBox="0 0 200 70" focusable="false">
      <defs>
        <linearGradient id={`${id}-cloth`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#7426b4" />
          <stop offset="0.55" stopColor="#43126e" />
          <stop offset="1" stopColor="#2a0a45" />
        </linearGradient>
      </defs>
      <path
        d="M12 24C32 2 168 2 188 24L197 60C188 68 179 57 167 63C155 70 146 57 133 63C121 70 111 58 100 63C89 70 79 57 67 63C54 70 45 57 33 63C21 70 12 61 3 60Z"
        fill={`url(#${id}-cloth)`}
      />
      <path d="M50 12C46 30 45 46 49 62M150 12C154 30 155 46 151 62" fill="none" stroke="#1d0633" strokeOpacity="0.4" strokeWidth="1.6" />
      <path d="M26 22C52 9 148 9 174 22" fill="none" stroke="#c49bee" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      <path d={spark(31, 38, 6)} />
      <path d={spark(66, 20, 3.6)} />
      <path d={spark(136, 22, 4.4)} />
      <path d={spark(168, 42, 6.5)} />
      <text x="100" y="51" textAnchor="middle">
        ?
      </text>
    </svg>
  );
}

/**
 * 03's control, in place of the slider (the owner's mock-up, 2026-12-26, and their notes): the
 * game in small. Three of the store's baskets, each under a cloth with a question mark:
 * picking one whisks its cloth off, lifts it and a ticket comes out with what it hid, and the
 * demo shows the win ("Instant win"). The three prizes are drawn again for every round.
 * "Shuffle" starts a round: the cloths go back on, the baskets change places a few times (one
 * passing over the other), and the demo returns to the first screen. Under them the game's
 * three steps, each a button for its screen. Reduced motion: no moves, a new round at once.
 */
function GameplayControl({ stops, front, choose }: GameplayControlProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [prizes, setPrizes] = useState(drawPrizes);
  const [opened, setOpened] = useState(NONE);
  // While shuffling: the place each basket stands at, and the two that are changing places.
  const [places, setPlaces] = useState(HOME);
  const [swap, setSwap] = useState<{ step: number; over: number; under: number } | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const [said, setSaid] = useState('');
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  // On the first screen every basket is covered; after it at least one is open (the middle one,
  // if the step was chosen below without a pick).
  const shown = front === 0 ? NONE : opened.some(Boolean) ? opened : MIDDLE;

  const pick = (index: number) => {
    if (shuffling) return;
    const prize = prizes[index] ?? 5;
    setOpened(shown.map((was, at) => was || at === index));
    setSaid(`The ${BASKETS[index]} basket: you won ${prize} extra ${prize === 1 ? 'ticket' : 'tickets'} for the draw.`);
    choose(1);
  };

  const shuffle = () => {
    if (shuffling) return;
    setOpened(NONE);
    setSaid('');
    choose(0);
    if (reducedMotion) {
      setPrizes(drawPrizes());
      return;
    }
    setShuffling(true);
    let order = [...HOME];
    let last = -1;
    for (let step = 0; step < SWAPS; step += 1) {
      let which = Math.floor(Math.random() * PAIRS.length);
      if (which === last) which = (which + 1) % PAIRS.length;
      last = which;
      const [a, b] = PAIRS[which] ?? [0, 1];
      // The baskets standing at places a and b change with each other.
      const next = order.map((place) => (place === a ? b : place === b ? a : place));
      const over = order.indexOf(a);
      const under = order.indexOf(b);
      order = next;
      timers.current.push(
        window.setTimeout(() => {
          setPlaces(next);
          setSwap({ step, over, under });
        }, WRAP_MS + step * SWAP_MS),
      );
    }
    // Done: every basket back at its own place at once (they look alike, so nothing is seen),
    // which keeps the buttons in their order; and the prizes drawn again.
    timers.current.push(
      window.setTimeout(() => {
        timers.current = [];
        setPlaces(HOME);
        setSwap(null);
        setPrizes(drawPrizes());
        setShuffling(false);
      }, WRAP_MS + SWAPS * SWAP_MS + 60),
    );
  };

  return (
    <div className={styles.sPlay}>
      <div className={styles.sPlayHead}>
        <h3 className={styles.sPlayTitle}>Which basket hides a prize?</h3>
        <button type="button" className={styles.sShuffle} aria-disabled={shuffling} onClick={shuffle}>
          <ShuffleIcon />
          Shuffle
        </button>
      </div>
      <div className={styles.sBaskets} data-shuffling={shuffling}>
        {BASKETS.map((name, index) => {
          const isOpen = shown[index] === true;
          const prize = prizes[index] ?? 5;
          const hop = swap && (swap.over === index ? 'over' : swap.under === index ? 'under' : null);
          return (
            <button
              key={name}
              type="button"
              className={styles.sBasket}
              style={{ '--shift': (places[index] ?? index) - index } as CSSVariables}
              data-open={isOpen}
              data-hop={hop && swap ? `${hop}${swap.step % 2}` : undefined}
              aria-pressed={isOpen}
              aria-disabled={shuffling}
              aria-label={isOpen ? `The ${name} basket: ${prize} extra ${prize === 1 ? 'ticket' : 'tickets'}` : `Pick the ${name} basket`}
              onClick={() => pick(index)}
            >
              <span className={styles.sBasketGlow} />
              <span className={styles.sBasketShade} />
              <span className={styles.sBasketLift}>
                <img className={styles.sBasketBack} src={basket} alt="" width={820} height={364} loading="lazy" decoding="async" />
                <span className={styles.sTicket}>
                  <b>+{prize}</b>
                </span>
                <img className={styles.sBasketFront} src={basket} alt="" width={820} height={364} loading="lazy" decoding="async" />
                <Wrap />
              </span>
            </button>
          );
        })}
      </div>
      <ol className={styles.sSteps} role="list">
        {stops.map((stop, index) => (
          <li key={stop}>
            <button type="button" aria-current={front === index ? 'step' : undefined} onClick={() => choose(index)}>
              {stop}
            </button>
          </li>
        ))}
      </ol>
      <p className="visually-hidden" aria-live="polite">
        {said}
      </p>
    </div>
  );
}

/** 02's sketch: a receipt to scan, three baskets to pick from; on a phone, a win; tickets; back in store. */
function Sketch({ className }: { className?: string }) {
  return (
    <DrawnSketch className={className}>
      <g transform={LEFT_PAGE}>
        <Word x={28} y={66} at={0} size={32} rotate={-2} tone="pen" w={254}>
          Summer promo
        </Word>
        {/* The sun. */}
        <Ink d={circle(334, 52, 20)} at={150} ms={300} tone="pen" bold />
        <Ink d="M334 20v-12M334 84v12M302 52h-12M366 52h12M311 29l-9-9M357 29l9-9M311 75l-9 9M357 75l9 9" at={380} ms={320} tone="pen" />
        {/* A receipt, torn off at its foot. */}
        <Ink d="M40 112h84v132l-10-9l-11 9l-10-9l-11 9l-10-9l-11 9l-11-9l-10 9z" at={500} ms={460} />
        <Ink d="M54 134h56M54 154h40M54 174h56M54 194h30" at={880} ms={260} />
        <Word x={142} y={164} at={950} size={24} w={121}>
          Scan your
        </Word>
        <Word x={142} y={194} at={1000} size={24} w={83}>
          receipt
        </Word>
        <Ink d={basketAt(30, 304)} at={1150} ms={320} bold />
        <Ink d={basketAt(134, 304)} at={1300} ms={320} bold />
        <Ink d={basketAt(238, 304)} at={1450} ms={320} bold />
        {[0, 1, 2].map((i) => (
          <Word key={i} x={55 + i * 104} y={342} at={1650 + i * 70} size={30} tone="pen2">
            ?
          </Word>
        ))}
        <Word x={206} y={404} at={1850} size={28} rotate={-3} tone="pen" w={127}>
          Pick one!
        </Word>
      </g>
      <Arrow d="M405 330C440 296 470 286 506 288" head="M506 288l-17-10M506 288l-13 15" at={1950} />
      <g transform={RIGHT_PAGE}>
        <Ink d={phone(28, 52)} at={2100} ms={520} bold />
        <Ink d={star(126, 196, 62, 40, 10)} at={2450} ms={460} tone="pen" bold />
        <Word x={96} y={210} at={2800} size={38} tone="pen2">
          +5
        </Word>
        <Ink d={basketAt(91, 300)} at={2700} ms={300} />
        <Word x={262} y={92} at={2850} size={30} rotate={-3} tone="pen" w={184}>
          Instant win!
        </Word>
        <Ink d="M264 108C320 116 380 108 440 104" at={2950} ms={240} tone="pen2" bold />
        {/* A ticket for the draw, its stub marked off. */}
        <Ink d={roundRect(268, 146, 176, 74, 10)} at={3000} ms={380} bold />
        <Ink d="M392 152v8m0 8v8m0 8v8m0 8v8M284 170h86M284 192h60" at={3300} ms={260} />
        <Word x={404} y={196} at={3400} size={30} tone="pen">
          6
        </Word>
        <Word x={268} y={254} at={3450} size={21} w={213}>
          tickets for the draw
        </Word>
        {/* The store. */}
        <Ink d="M286 398v-58h128v58zM278 340l14-26h116l14 26M336 398v-34h28v34" at={3500} ms={460} bold />
        <Word x={270} y={440} at={3800} size={25} tone="pen" w={166}>
          Back in store
        </Word>
      </g>
    </DrawnSketch>
  );
}

/**
 * Summer Pick'n Win (Van den Tweel Supermarket): an instant-win game on a beach. Its first
 * screen is that beach, light, with the copy in the supermarket's dark purple: no board, bulbs,
 * ring or stickers. The steps' pictures: a receipt, the store's basket, tickets. 01 is the
 * beach's sand (a picture); 03 is played with the store's baskets.
 */
export const summerPickNWinKit: CampaignKit = {
  banner: 'full',
  lights: false,
  ring: false,
  facts: false,
  Backdrop,
  stepIcons: [
    { src: stepReceipt, width: 156, height: 160 },
    { src: stepBasket, width: 194, height: 164 },
    { src: stepTickets, width: 184, height: 150 },
  ],
  Scene,
  scene: 'picture',
  mark: 'ticket',
  Sketch,
  stops: [
    { label: 'Pick a basket', still: 'Pick a basket' },
    { label: 'Instant win', still: 'Instant win' },
    { label: 'Your tickets', still: 'Your tickets' },
  ],
  GameplayControl,
  ResultsIcon: ScannerIcon,
  paperBrand: ['Pick’n', 'Win'],
};
