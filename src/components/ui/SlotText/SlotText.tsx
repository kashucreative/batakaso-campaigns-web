import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';
import { cx } from '../../../lib/cx';
import type { CSSVariables } from '../../../lib/cssVars';
import {
  buildSlotModel,
  type SlotGlyph,
  type SlotHighlight,
  type SlotLine,
  type SlotSubstitute,
} from './model';
import { DEFAULT_SLOT_TIMING, getSlotTextDuration, type SlotTiming } from './timing';
import styles from './SlotText.module.css';

type SlotTextElement = 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';

/** hidden: waiting for `play` · spinning: reels animating · settled: plain, selectable text */
type Phase = 'hidden' | 'spinning' | 'settled';

export interface SlotTextProps {
  /** Text to animate. Use `\n` for a forced line break; words never break internally. */
  text: string;
  as?: SlotTextElement;
  id?: string;
  /**
   * Class of the root element. Besides typography it can set the styling hooks
   * `--slot-filler-*`, `--slot-reel-window`, `--slot-reel-bleed` and `--slot-reel-ease`
   * (see SlotText.module.css).
   */
  className?: string;
  /** Substrings to style (e.g. an accent colour). Pass a stable array to avoid rebuilding reels. */
  highlights?: readonly SlotHighlight[];
  /**
   * Characters to draw as something other than text (e.g. an icon for a full stop). Optional;
   * the accessible text is not affected. Pass a stable array to avoid rebuilding reels.
   */
  substitutes?: readonly SlotSubstitute[];
  /** Starts the roll when true. Text stays hidden (but accessible) until then. */
  play?: boolean;
  timing?: Partial<SlotTiming>;
}

const NO_HIGHLIGHTS: readonly SlotHighlight[] = [];
const NO_SUBSTITUTES: readonly SlotSubstitute[] = [];

/**
 * Slot-machine text: each letter is a reel that rolls vertically into place,
 * reels start together and stop left to right. Renders plain text once settled,
 * and immediately under prefers-reduced-motion.
 */
export function SlotText({
  text,
  as: Tag = 'span',
  id,
  className,
  highlights = NO_HIGHLIGHTS,
  substitutes = NO_SUBSTITUTES,
  play = true,
  timing,
}: SlotTextProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [finished, setFinished] = useState(false);
  // The short fade is for a first render under reduced motion only; a later
  // preference change must not re-fade (or re-spin) text that is already shown.
  const [fadeOnMount] = useState(reducedMotion);

  // Latch the settled state so turning reduced motion off later can't replay the roll.
  if (reducedMotion && !finished) setFinished(true);

  const { stagger, duration, durationStep, cells } = { ...DEFAULT_SLOT_TIMING, ...timing };
  const lines = useMemo(
    () => buildSlotModel(text, highlights, { stagger, duration, durationStep, cells }, substitutes),
    [text, highlights, substitutes, stagger, duration, durationStep, cells],
  );
  const totalDuration = getSlotTextDuration(text, { stagger, duration, durationStep, cells });

  const phase: Phase = reducedMotion || finished ? 'settled' : play ? 'spinning' : 'hidden';

  useEffect(() => {
    if (phase !== 'spinning') return;
    const timeoutId = window.setTimeout(() => setFinished(true), totalDuration);
    return () => window.clearTimeout(timeoutId);
  }, [phase, totalDuration]);

  if (phase === 'spinning') {
    return (
      <Tag id={id} className={cx(styles.root, className)}>
        <span className="visually-hidden">{text.replace(/\s+/g, ' ').trim()}</span>
        <span className={styles.reels} aria-hidden="true">
          {lines.map((line, lineIndex) => (
            <span key={lineIndex} className={styles.line}>
              {line.map((word, wordIndex) => (
                <Fragment key={wordIndex}>
                  {wordIndex > 0 && ' '}
                  <span className={styles.word}>
                    {word.glyphs.map((glyph) => (
                      <Reel key={glyph.index} glyph={glyph} />
                    ))}
                  </span>
                </Fragment>
              ))}
            </span>
          ))}
        </span>
      </Tag>
    );
  }

  return (
    <Tag
      id={id}
      className={cx(
        styles.root,
        phase === 'hidden' && styles.hidden,
        phase === 'settled' && fadeOnMount && styles.fadeIn,
        className,
      )}
    >
      <StaticLines lines={lines} />
    </Tag>
  );
}

function Reel({ glyph }: { glyph: SlotGlyph }) {
  const style: CSSVariables = {
    '--reel-delay': `${glyph.timing.delay}ms`,
    '--reel-duration': `${glyph.timing.duration}ms`,
    '--reel-cells': glyph.timing.cells,
    '--reel-land': `${glyph.timing.landAt}ms`,
  };
  const { substitute } = glyph;
  const faces = substitute?.fillers;
  // A substituted glyph cycles through its own fillers, as many as its reel has cells.
  const fillers: readonly ReactNode[] =
    faces && faces.length > 0 ? glyph.fillers.map((_, k) => faces[k % faces.length]) : glyph.fillers;

  return (
    <span className={cx(styles.reel, glyph.className)} style={style}>
      <span className={styles.track}>
        <span className={styles.glyph}>{substitute ? substitute.glyph : glyph.char}</span>
        <span className={styles.fillers}>
          {fillers.map((filler, fillerIndex) => (
            <span key={fillerIndex} className={styles.filler}>
              {filler}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

/** Same line/word structure as the reels, so swapping between them causes no layout shift. */
function StaticLines({ lines }: { lines: SlotLine[] }) {
  return lines.map((line, lineIndex) => (
    <Fragment key={lineIndex}>
      {lineIndex > 0 && ' '}
      <span className={styles.line}>
        {line.map((word, wordIndex) => (
          <Fragment key={wordIndex}>
            {wordIndex > 0 && ' '}
            <span className={styles.word}>
              {word.runs.map((run, runIndex) =>
                run.substitute ? (
                  // The character stays in the text for assistive technology; its substitute is decoration.
                  <span key={runIndex} className={run.className}>
                    <span className="visually-hidden">{run.text}</span>
                    <span aria-hidden="true">{run.substitute.glyph}</span>
                  </span>
                ) : run.className ? (
                  <span key={runIndex} className={run.className}>
                    {run.text}
                  </span>
                ) : (
                  <Fragment key={runIndex}>{run.text}</Fragment>
                ),
              )}
            </span>
          </Fragment>
        ))}
      </span>
    </Fragment>
  ));
}
