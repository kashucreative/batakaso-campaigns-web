import type { CSSProperties, Ref } from 'react';
import styles from './HallEntrance.module.css';

/**
 * The entrance at the end of the hall, after the owner's reference (2026-12-23): black double
 * doors standing ajar in a thick black portal with a line of mint neon round it, a "Welcome to
 * Batakaso" sign with bulbs over it, and a neon "OPEN 24/7" sign with an arrow on the wall beside
 * it. The room beyond is kept dim (owner: not too revealing). Their light lies in the glossy
 * floor in front of them.
 *
 * All of it is flat, in the plane of the end wall: the doors' swing is drawn with a perspective
 * of their own, so the whole entrance can fade as one and the doorway can clip what is behind it.
 * Sizes are in `--u`, a hundredth of the portal's width. Decorative (the gallery's decor is
 * `aria-hidden`).
 */

/**
 * The clear way through the portal with its doors wide open, as a share of its width (the rest
 * is its frame and the two open doors): the end card keeps inside it.
 */
export const PORTAL_CLEAR = 0.66;

/** Neon letters as single lines (glass tubes) with round ends, each in a box 22 wide and 28 high. */
const TUBE_LETTERS = {
  O: 'M11 0a11 11 0 0 1 11 11v6a11 11 0 0 1-22 0v-6a11 11 0 0 1 11-11z',
  P: 'M0 28V0h12.5a8.25 8.25 0 0 1 0 16.5H0',
  E: 'M20 0H0v28h20M0 14h16',
  N: 'M0 28V0l22 28V0',
  2: 'M1 7.5a10 7.5 0 0 1 20 0c0 6.5-7 9.5-20 20.5h21',
  4: 'M16 28V0L0 19.5h22',
  7: 'M0 0h22L9 28',
  '-': 'M0 0h22',
} as const;

/**
 * "OPEN" down the sign, filling the blue tube to its foot, and "24", a line and "7" beside it
 * (owner): [letter, x, y, scale].
 */
const OPEN_TUBES: [keyof typeof TUBE_LETTERS, number, number, number][] = [
  ['O', 84, 30, 2.2],
  ['P', 85, 108, 2.2],
  ['E', 86, 186, 2.2],
  ['N', 84, 264, 2.2],
];
const HOURS_TUBES: [keyof typeof TUBE_LETTERS, number, number, number][] = [
  [2, 172, 32, 1.5],
  [4, 172, 88, 1.5],
  ['-', 172, 147, 1.5],
  [7, 172, 164, 1.5],
];
/** The blue tube round them: an upright box that turns into an arrow toward the door. */
const ARROW_TUBE = 'M64 14H152V286H190V262L240 318L190 374V350H64Z';

/** The welcome sign's face, and its seven letters on their discs. */
const WELCOME_FACE = 'M14 183Q14 160 60 152L300 122L540 152Q586 160 586 183Q586 206 540 214L300 282L60 214Q14 206 14 183Z';
const WELCOME_LETTERS = Array.from('WELCOME');
const WELCOME_BULBS = 62;

/** The star on top: eight points, the upright and level ones longer. */
const STAR = Array.from({ length: 16 }, (_, index) => {
  const radius = index % 2 ? 9 : index % 4 ? 23 : index % 8 ? 40 : 44;
  const angle = (index * Math.PI) / 8;
  return `${(300 + Math.sin(angle) * radius).toFixed(1)},${(44 - Math.cos(angle) * radius).toFixed(1)}`;
}).join(' ');

function Tubes({ letters }: { letters: [keyof typeof TUBE_LETTERS, number, number, number][] }) {
  return (
    <>
      {letters.map(([letter, x, y, scale]) => (
        <path key={`${letter}${y}`} d={TUBE_LETTERS[letter]} transform={`translate(${x} ${y}) scale(${scale})`} />
      ))}
    </>
  );
}

interface HallEntranceProps {
  /** The portal: its size, and how far its foot is above the floor. */
  width: number;
  height: number;
  lift: number;
  /** How far the welcome sign stands over the portal's top (`doorRise` in the geometry): its width follows. */
  rise: number;
  /** The whole entrance: its opacity and `--open` (0 ajar, 1 wide open) are written on it. */
  entranceRef: Ref<HTMLSpanElement>;
}

export function HallEntrance({ width, height, lift, rise, entranceRef }: HallEntranceProps) {
  // The sign is 600 : 290 and its point is 8% of the portal's width down the portal.
  const welcomeWidth = Math.round(((rise + width * 0.08) * 600) / 290);
  return (
    <span
      ref={entranceRef}
      className={styles.entrance}
      style={{ width, height, bottom: lift, '--u': `${width / 100}px` } as CSSProperties}
    >
      {/* The entrance's light in the floor: under the neon sign, between the doors, at the portal's feet. */}
      <span className={styles.floor} />
      {/* The neon sign on the wall, left of the door: each tube twice (its glow, then its core). */}
      <span className={styles.open}>
        <svg viewBox="0 0 250 390" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <g className={styles.mount}>
            <rect x="2" y="60" width="11" height="46" rx="2" />
            <rect x="12" y="78" width="54" height="9" />
            <rect x="2" y="276" width="11" height="46" rx="2" />
            <rect x="12" y="294" width="54" height="9" />
          </g>
          <g className={styles.blue}>
            <path className={styles.tube} d={ARROW_TUBE} />
            <path className={styles.core} d={ARROW_TUBE} />
          </g>
          <g className={styles.red}>
            <g className={styles.tube}>
              <Tubes letters={OPEN_TUBES} />
            </g>
            <g className={styles.core}>
              <Tubes letters={OPEN_TUBES} />
            </g>
          </g>
          <g className={`${styles.red} ${styles.hours}`}>
            <g className={styles.tube}>
              <Tubes letters={HOURS_TUBES} />
            </g>
            <g className={styles.core}>
              <Tubes letters={HOURS_TUBES} />
            </g>
          </g>
        </svg>
      </span>

      <span className={styles.portal}>
        <span className={styles.doorway}>
          {[0, 1].map((side) => (
            <span key={side} className={styles.leaf}>
              <span className={styles.glass} />
              <span className={styles.handle} />
              <span className={styles.hinge} />
              <span className={styles.hinge} />
            </span>
          ))}
        </span>
      </span>

      <span className={styles.welcome} style={{ width: welcomeWidth }}>
        <svg viewBox="0 0 600 290">
          <defs>
            <linearGradient id="welcome-face" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset="1" stopColor="#f1dcae" />
            </linearGradient>
            <linearGradient id="welcome-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f1c152" />
              <stop offset="1" stopColor="#b8770f" />
            </linearGradient>
          </defs>
          {/* Its fixings, the star on its pole, then the face in its gold rim. */}
          <rect className={styles.fixing} x="0" y="170" width="18" height="26" rx="2" />
          <rect className={styles.fixing} x="582" y="170" width="18" height="26" rx="2" />
          <rect className={styles.fixing} x="297" y="70" width="6" height="42" />
          <polygon className={styles.star} points={STAR} />
          <circle className={styles.starHeart} cx="300" cy="44" r="6" />
          <path className={styles.rim} d={WELCOME_FACE} stroke="url(#welcome-gold)" />
          <path className={styles.face} d={WELCOME_FACE} fill="url(#welcome-face)" />
          <path className={styles.bulbs} d={WELCOME_FACE} pathLength={WELCOME_BULBS} />
          {WELCOME_LETTERS.map((letter, index) => {
            const offset = index - (WELCOME_LETTERS.length - 1) / 2;
            const x = 300 + offset * 47;
            const y = 100 + offset * offset * 0.9;
            return (
              <g key={index}>
                <circle className={styles.disc} cx={x} cy={y} r="21" stroke="url(#welcome-gold)" />
                <text className={styles.discLetter} x={x} y={y} dy="0.36em">
                  {letter}
                </text>
              </g>
            );
          })}
          <path className={styles.rule} d="M212 150H268M332 150H388" />
          <text className={styles.to} x="300" y="158">
            TO
          </text>
          <text className={styles.name} x="300" y="216" textLength="362" lengthAdjust="spacingAndGlyphs">
            BATAKASO
          </text>
        </svg>
      </span>
    </span>
  );
}
