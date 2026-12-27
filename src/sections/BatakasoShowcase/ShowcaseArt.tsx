import { useId, type CSSProperties } from 'react';

/*
 * The showcase's drawings: two solid glyphs that stand in for display type (a trophy and a
 * wizard's hat with a wand), and the thin football-pitch markings behind the screen. All are
 * decorative (aria-hidden).
 */

/**
 * A solid trophy (cup, two handles, stem, base) drawn to sit in a line of display type: its
 * bottom on the baseline, its top at the cap height, filled with the text colour.
 */
export function TrophyGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 6 100 90" aria-hidden="true" focusable="false">
      <path
        d={[
          // The cup.
          'M22 6 H78 V25 Q78 52 50 59 Q22 52 22 25 Z',
          // The handles (both wound like the cup, so where they overlap it stays solid).
          'M24 11 V23 H14 Q15 34 29 37 L27 48 Q2 42 1 22 V17 Q1 11 7 11 Z',
          'M76 11 H93 Q99 11 99 17 V22 Q98 42 73 48 L71 37 Q85 34 86 23 V23 H76 Z',
          // The stem, its collar and the base.
          'M43 57 H57 V71 H43 Z',
          'M36 71 H64 L67 80 H33 Z',
          'M26 84 H74 Q77 84 77 87 V96 H23 V87 Q23 84 26 84 Z',
        ].join(' ')}
      />
    </svg>
  );
}

/** The wand, from its handle (low left, in front of the brim) up to its tip (right). */
const WAND = 'M35.8 89.6 L40.2 94.4 L86.2 52.4 L81.8 47.6 Z';

/**
 * A solid wizard's hat: a tall cone whose tip is bent over, with a crescent moon and a star cut
 * out of it, on a wide curved brim; a long magic wand crosses in front of the brim, with a
 * four-point sparkle at its tip. A thin gap is cut around the wand (a mask), so it reads in
 * front of the hat in one colour. Drawn like the trophy, to the same box: bottom on the
 * baseline, top at the cap height.
 */
export function WizardHatGlyph({ className }: { className?: string }) {
  // An id safe in url(#...), whatever characters useId uses.
  const maskId = `wand-gap-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className={className} viewBox="0 6 100 90" aria-hidden="true" focusable="false">
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <rect width="100" height="100" fill="#fff" />
        <path d={WAND} fill="#000" stroke="#000" strokeWidth="7" strokeLinejoin="round" />
      </mask>
      <g mask={`url(#${maskId})`}>
        {/* The cone (its tip bent over to the right), with the moon and the star cut out. */}
        <path
          fillRule="evenodd"
          d={[
            'M18 80 C26 60 34 36 43 18 Q47 9 57 9 Q68 10 72 24 Q64 18 58 21 C59 42 66 62 76 80 Z',
            'M51 33 A6 6 0 1 0 51 45 A7.5 7.5 0 0 1 51 33 Z',
            'M44 53 Q42.8 59.2 37 60.5 Q42.8 61.8 44 68 Q45.2 61.8 51 60.5 Q45.2 59.2 44 53 Z',
          ].join(' ')}
        />
        {/* The brim, wide and curved up at its ends. */}
        <path d="M1 82 Q22 74 47 74 Q72 74 93 82 Q74 95 47 95 Q20 95 1 82 Z" />
      </g>
      {/* The wand and the sparkle at its tip. */}
      <path d={WAND} />
      <path d="M90 27 Q91.6 38.4 100 40 Q91.6 41.6 90 53 Q88.4 41.6 78 40 Q88.4 38.4 90 27 Z" />
    </svg>
  );
}

/**
 * A football pitch, 105 x 68 m at 10 units a metre, with a margin for the stroke. Each line with
 * its length in those units (for the light that runs along it).
 */
const PITCH_LINES = [
  // Touchlines and goal lines.
  { d: 'M0 0 H1050 V680 H0 Z', length: 3460 },
  // Halfway line and centre circle.
  { d: 'M525 0 V680', length: 680 },
  { d: 'M525 248.5 A91.5 91.5 0 1 1 525 431.5 A91.5 91.5 0 1 1 525 248.5', length: 575 },
  // Penalty areas, goal areas and the arcs at the top of the boxes.
  { d: 'M0 138.5 H165 V541.5 H0', length: 733 },
  { d: 'M1050 138.5 H885 V541.5 H1050', length: 733 },
  { d: 'M0 248.4 H55 V431.6 H0', length: 293 },
  { d: 'M1050 248.4 H995 V431.6 H1050', length: 293 },
  { d: 'M165 266.9 A91.5 91.5 0 0 1 165 413.1', length: 170 },
  { d: 'M885 266.9 A91.5 91.5 0 0 0 885 413.1', length: 170 },
] as const;

/** The light's speed along the lines (units a second) and its shortest run. */
const LIGHT_SPEED = 480;
const LIGHT_MIN_RUN = 1.4;

/**
 * The pitch markings behind the screen; each line draws itself in (see the CSS). Over them, a
 * light runs along each line like current through a circuit: one short glowing pulse per line,
 * start to end, then a rest, each line on its own beat (`.light`, CSS; settled only).
 */
export function PitchLines({ className, lightClassName }: { className?: string; lightClassName?: string }) {
  return (
    <svg className={className} viewBox="-12 -12 1074 704" aria-hidden="true" focusable="false">
      {PITCH_LINES.map(({ d }, index) => (
        <path key={d} d={d} pathLength={1} style={{ '--n': index } as CSSProperties} />
      ))}
      <g className={lightClassName}>
        {PITCH_LINES.map(({ d, length }, index) => {
          const run = Math.max(length / LIGHT_SPEED, LIGHT_MIN_RUN);
          return (
            <path
              key={d}
              d={d}
              style={
                {
                  // In px (= user units): unitless numbers would not interpolate.
                  '--len': `${length}px`,
                  '--run': `${run.toFixed(2)}s`,
                  // Out of step: each line starts at its own point in its cycle.
                  '--phase': `${(-((index * 0.618) % 1) * run * 1.25).toFixed(2)}s`,
                } as CSSProperties
              }
            />
          );
        })}
      </g>
    </svg>
  );
}
