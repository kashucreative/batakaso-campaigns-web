import { useId, useLayoutEffect, useRef, useState, type AnimationEvent } from 'react';
import { Container } from '../../components/layout/Container';
import { benefits, benefitsBoard } from '../../content/benefits';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import type { CSSVariables } from '../../lib/cssVars';
import styles from './Benefits.module.css';
import { RunnerTrack } from './RunnerTrack';
import { useEntryReplay } from '../../hooks/useEntryReplay';

/**
 * A square of the board: a letter, or a blank. `outer` blanks are dropped on small boards.
 * Every letter turns over in reading order: the solved words first (`order`), then GOALS.
 */
interface BoardSlot {
  letter: string | null;
  /** The letter's place in the solved words, which turn over first. */
  order?: number;
  /** Index into `benefits` for the GOALS tiles, which turn over after them. */
  goal?: number;
  outer: boolean;
}

/** Blank tiles at each end of the top row, so it reads as a board and not as text. */
const OUTER_FILLERS = 1;

// Each word's characters are split once; everything below derives from these arrays.
const SOLVED_WORDS: readonly (readonly string[])[] = benefitsBoard.solved
  .toUpperCase()
  .split(/\s+/)
  .map((word) => [...word]);

const blank = (outer: boolean): BoardSlot => ({ letter: null, outer });

const SOLVED_LETTERS = SOLVED_WORDS.reduce((count, word) => count + word.length, 0);

/** "_ B U I L T _ F O R _" */
const TOP_ROW: readonly BoardSlot[] = [
  ...Array.from({ length: OUTER_FILLERS }, () => blank(true)),
  ...SOLVED_WORDS.flatMap((word, wordIndex) => {
    const before = SOLVED_WORDS.slice(0, wordIndex).reduce((count, previous) => count + previous.length, 0);
    return [
      ...(wordIndex > 0 ? [blank(false)] : []),
      ...word.map((letter, index) => ({ letter, order: before + index, outer: false })),
    ];
  }),
  ...Array.from({ length: OUTER_FILLERS }, () => blank(true)),
];

/** "_ _ _ G O A L S _ _ _": the hidden word as one block, centred under the top row. */
const GOALS_PAD = (TOP_ROW.length - benefits.length) / 2;
if (!Number.isInteger(GOALS_PAD) || GOALS_PAD < 0) {
  throw new Error('Benefits: the GOALS row cannot be centred under the top row');
}
const GOALS_ROW: readonly BoardSlot[] = [
  ...Array.from({ length: GOALS_PAD }, (_, index) => blank(index < OUTER_FILLERS)),
  ...benefits.map((benefit, index) => ({ letter: benefit.letter, goal: index, outer: false })),
  ...Array.from({ length: GOALS_PAD }, (_, index) => blank(index >= GOALS_PAD - OUTER_FILLERS)),
];

const BOARD_NAME = `${benefitsBoard.solved} ${benefitsBoard.hidden}`;

/**
 * Each GOALS tile's colours, in order (custom properties in Benefits.module.css): the brand
 * palette (owner): G and S fresh green, O and L soft gray, A primary blue. `face` is the tile,
 * `ink` its letter, `light` its bulb and travelling light.
 */
const TILES = [
  { face: 'green', ink: 'ink-dark', light: 'green' },
  { face: 'gray', ink: 'ink-dark', light: 'gray' },
  { face: 'blue', ink: 'ink-light', light: 'blue' },
  { face: 'gray', ink: 'ink-dark', light: 'gray' },
  { face: 'green', ink: 'ink-dark', light: 'green' },
] as const;
const tileOf = (goal: number) => TILES[goal % TILES.length] ?? TILES[0];
/** The tile's own colours (the GOALS tile). */
const tileFace = (goal: number) => ({
  '--tile': `var(--goal-${tileOf(goal).face})`,
  '--tile-ink': `var(--goal-${tileOf(goal).ink})`,
});
/** Its light's colour (the bulb, the travelling light). */
const tileColour = (goal: number) => `var(--goal-${tileOf(goal).light})`;

/** The pillars sit in columns under the board from here (they travel to their bulbs). */
const COLUMNS_QUERY = '(min-width: 1100px)';

/** Copies of each travelling light, the light itself first, then its fading trail. */
const TRAIL = [0, 1, 2] as const;

/** A light's journey, in px within the section: from under its tile to its column's bulb. */
interface LightPath {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** Layout position of `element` within `root` (transforms ignored), or null if not inside it. */
function offsetWithin(element: HTMLElement, root: HTMLElement): { x: number; y: number } | null {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && node !== root) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null;
  }
  return node === root ? { x, y } : null;
}

/**
 * Each light's path, from the bottom centre of its tile to the centre of its bulb. Null when
 * anything cannot be measured: the bulbs then simply light up, without the journey.
 */
function measureLights(
  root: HTMLElement,
  tiles: readonly (HTMLElement | null)[],
  bulbs: readonly (HTMLElement | null)[],
): LightPath[] | null {
  const paths: LightPath[] = [];
  for (let index = 0; index < benefits.length; index += 1) {
    const tile = tiles[index];
    const bulb = bulbs[index];
    if (!tile || !bulb || !tile.offsetWidth || !bulb.offsetWidth) return null;
    const from = offsetWithin(tile, root);
    const to = offsetWithin(bulb, root);
    if (!from || !to) return null;
    const x = from.x + tile.offsetWidth / 2;
    const y = from.y + tile.offsetHeight;
    const dy = to.y + bulb.offsetHeight / 2 - y;
    if (dy <= 0) return null;
    paths.push({ x, y, dx: to.x + bulb.offsetWidth / 2 - x, dy });
  }
  return paths;
}

/**
 * "Built for goals": a word-guessing board as the section heading. When the board first scrolls
 * into view, its letters turn over one by one in reading order, "Built for" first (landing as
 * solved tiles), then GOALS (landing in colour). As each GOALS tile lands, a small light drops out of it and glides down to its pillar's column, where
 * it stays lit as a bulb, and the pillar (heading and line) appears. Soft spotlights light the
 * board.
 *
 * The entrance is CSS, keyed to the `revealed` class and custom-property delays; JS only
 * measures where the lights travel, afresh at each play. It plays each time the board is
 * scrolled into from above; leaving downward resets it unseen, entering from below shows the
 * final state. After it has played, the `motion` class goes and the final state is still. As
 * soon as reduced motion is seen it is still for good. Reduced motion and print get the final
 * state from the start. On narrow screens the pillars are a list and their bulbs light up in
 * turn, without the journey. A line-runner track closes the section, towards the next one.
 */
export function Benefits() {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLHeadingElement>(null);
  const lastTextRef = useRef<HTMLParagraphElement>(null);
  const tileRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const bulbRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const reducedMotion = usePrefersReducedMotion();
  const [stillForGood, setStillForGood] = useState(reducedMotion);
  const [lights, setLights] = useState<LightPath[] | null>(null);

  // Latch: reduced motion at any moment means the final state from then on, never animated.
  if (reducedMotion && !stillForGood) setStillForGood(true);

  // Plays each time the board is scrolled into from above (see useEntryReplay).
  const [entry, finishEntry] = useEntryReplay(boardRef, { disabled: stillForGood });
  const travelling = entry === 'playing';

  // Where the lights travel: measured once at the reveal (before paint), again on resize while
  // the entrance runs. Only with the pillars in columns. Whether they travel at all is decided
  // at the reveal: lights mounted later would start their delays late (or replay), so once they
  // are dropped (the window narrowed to the list layout) they never come back.
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!travelling || !section) return;
    if (!window.matchMedia(COLUMNS_QUERY).matches) {
      setLights(null);
      return;
    }
    let dropped = false;
    const measure = () => {
      if (dropped) return;
      if (!window.matchMedia(COLUMNS_QUERY).matches) {
        dropped = true;
        setLights(null);
        return;
      }
      setLights(measureLights(section, tileRefs.current, bulbRefs.current));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [travelling]);

  // The last pillar's text is the last thing to land: from then on, the final state (until a
  // reset).
  const handleAnimationEnd = (event: AnimationEvent) => {
    if (event.target === lastTextRef.current) finishEntry();
  };

  return (
    <section
      ref={sectionRef}
      id="benefits"
      className={cx(styles.benefits, entry !== 'done' && styles.motion, entry !== 'waiting' && styles.revealed)}
      style={{ '--solved-letters': SOLVED_LETTERS } as CSSVariables}
      aria-labelledby={titleId}
      onAnimationEnd={handleAnimationEnd}
    >
      <div className={cx(styles.spot, styles.spotLeft)} aria-hidden="true" />
      <div className={cx(styles.spot, styles.spotRight)} aria-hidden="true" />

      <Container className={styles.inner}>
        <p className={cx('t-label', styles.label)}>Why play</p>

        <div className={styles.boardWrap}>
          <h2 ref={boardRef} id={titleId} className={styles.board}>
            <span className="visually-hidden">{BOARD_NAME}</span>

            {[TOP_ROW, GOALS_ROW].map((row, rowIndex) => (
              <span key={rowIndex} className={cx(styles.row, rowIndex > 0 && styles.goalsRow)} aria-hidden="true">
                {row.map((slot, index) => {
                  if (slot.letter === null) {
                    return (
                      <span
                        key={index}
                        className={cx(styles.tile, styles.blank, slot.outer && styles.outer)}
                        style={{ '--i': index } as CSSVariables}
                      />
                    );
                  }
                  const goal = slot.goal;
                  if (goal === undefined) {
                    return (
                      <span
                        key={index}
                        className={cx(styles.flipSlot, styles.solvedSlot)}
                        style={{ '--k': slot.order ?? 0 } as CSSVariables}
                      >
                        <span className={styles.flipTile}>
                          <span className={cx(styles.face, styles.front)} />
                          <span className={cx(styles.face, styles.back, styles.solved)}>{slot.letter}</span>
                        </span>
                      </span>
                    );
                  }
                  return (
                    <span
                      key={index}
                      ref={(element) => {
                        tileRefs.current[goal] = element;
                      }}
                      className={cx(styles.flipSlot, styles.goalSlot)}
                      style={{ '--g': goal, ...tileFace(goal) } as CSSVariables}
                    >
                      <span className={styles.flipTile}>
                        <span className={cx(styles.face, styles.front)} />
                        <span className={cx(styles.face, styles.back, styles.goalBack)}>{slot.letter}</span>
                      </span>
                    </span>
                  );
                })}
              </span>
            ))}
          </h2>

          <ul role="list" className={styles.pillars}>
            {benefits.map((benefit, index) => (
              <li
                key={benefit.id}
                className={styles.pillar}
                style={{ '--g': index, '--tile': tileColour(index) } as CSSVariables}
              >
                <span
                  ref={(element) => {
                    bulbRefs.current[index] = element;
                  }}
                  className={styles.bulb}
                  aria-hidden="true"
                />
                <h3 className={styles.pillarTitle}>{benefit.title}</h3>
                <p
                  ref={index === benefits.length - 1 ? lastTextRef : undefined}
                  className={cx('t-body', styles.pillarText)}
                >
                  {benefit.text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </Container>

      {/* In its own container, so its ends line up with the next section's content edges. */}
      <Container className={styles.track}>
        {/* The run waits for the board's entrance to end (the last pillar's text has landed),
            and then starts only with the track in view (owner, 2026-12-28). */}
        <RunnerTrack still={stillForGood} hold={entry !== 'done'} />
      </Container>

      {/* The travelling lights: two nested layers per copy, x and y eased differently, so
          each glides along a soft curve. */}
      {travelling && lights && (
        <div className={styles.lights} aria-hidden="true">
          {lights.map((path, index) =>
            TRAIL.map((copy) => (
              <span
                key={`${index}-${copy}`}
                className={styles.lightX}
                style={
                  {
                    '--g': index,
                    '--tile': tileColour(index),
                    '--copy': copy,
                    '--x': `${path.x}px`,
                    '--y': `${path.y}px`,
                    '--dx': `${path.dx}px`,
                    '--dy': `${path.dy}px`,
                  } as CSSVariables
                }
              >
                <span className={styles.lightY}>
                  <span className={styles.light} />
                </span>
              </span>
            )),
          )}
        </div>
      )}
    </section>
  );
}
