import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cx } from '../../lib/cx';
import styles from './MagicWord.module.css';

/** How long each word stays (ms): the first (the name) longer, the others a beat. */
const HOLD_FIRST_MS = 3600;
const HOLD_MS = 1500;
/** The sparkles that twinkle round the word at each change: place (% of the word box), size, delay. */
const SPARKLES = [
  { x: 4, y: 18, s: 0.22, d: 0 },
  { x: 30, y: -6, s: 0.16, d: 90 },
  { x: 58, y: 8, s: 0.26, d: 40 },
  { x: 86, y: -2, s: 0.18, d: 140 },
  { x: 72, y: 88, s: 0.2, d: 60 },
  { x: 18, y: 92, s: 0.15, d: 170 },
] as const;

export interface MagicWordProps {
  /** The words in turn; the first is the real one (the title), the others are decoration. */
  words: readonly string[];
  /** Whether it may change words (the reveal has ended, motion is welcome). Off: the first word. */
  enabled: boolean;
}

/**
 * The title's word that "magically" turns into the next one and back: Batakaso, Predict, Win,
 * Batakaso… (owner). At each change the old word's letters lift, swell and blur away, the new
 * one's letters condense out of a blur one after another, a few sparkles twinkle, and the word's
 * width glides to the new one (so what follows it, the title's ball, moves with it). Only while
 * enabled and on screen; otherwise, and for assistive technology, it is the first word.
 */
export function MagicWord({ words, enabled }: MagicWordProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [changes, setChanges] = useState(0);
  const [widths, setWidths] = useState<number[] | null>(null);
  const [inView, setInView] = useState(false);
  const running = enabled && inView && words.length > 1;

  // Each word's width, for the gliding width (again when the fonts are in and on resize). Keyed
  // by the words' text (the caller may pass a new array each render); unchanged widths keep the
  // state as it is.
  const wordsKey = words.join('|');
  useLayoutEffect(() => {
    const measure = () => {
      const next = wordRefs.current.map((word) => (word ? Math.ceil(word.getBoundingClientRect().width) : 0));
      setWidths((current) => (current && current.join() === next.join() ? current : next));
    };
    measure();
    void document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [wordsKey]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([record]) => setInView(record?.isIntersecting ?? false));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // Not running: back to the first word, at once (no animation).
  const [wasRunning, setWasRunning] = useState(running);
  if (running !== wasRunning) {
    setWasRunning(running);
    if (!running && !enabled) {
      setIndex(0);
      setPrevious(null);
      setChanges(0);
    }
  }

  useEffect(() => {
    if (!running) return;
    const timeoutId = window.setTimeout(
      () => {
        setPrevious(index);
        setIndex((index + 1) % words.length);
        setChanges((count) => count + 1);
      },
      index === 0 ? HOLD_FIRST_MS : HOLD_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [running, index, words.length]);

  const width = widths?.[index];
  const style = width ? ({ '--w': `${width}px` } as CSSProperties) : undefined;

  return (
    <span ref={rootRef} className={styles.magic}>
      <span className="visually-hidden">{words[0]}</span>
      <span className={cx(styles.words, width !== undefined && styles.sized)} style={style} aria-hidden="true">
        {words.map((word, wordIndex) => (
          <span
            key={word}
            ref={(element) => {
              wordRefs.current[wordIndex] = element;
            }}
            className={cx(
              styles.word,
              wordIndex === index && styles.on,
              wordIndex === previous && styles.off,
              changes > 0 && styles.animated,
            )}
          >
            {[...word].map((letter, letterIndex) => (
              <span key={letterIndex} className={styles.letter} style={{ '--l': letterIndex } as CSSProperties}>
                {letter}
              </span>
            ))}
          </span>
        ))}
        {changes > 0 && (
          <span key={changes} className={styles.sparkles}>
            {SPARKLES.map((sparkle, sparkleIndex) => (
              <span
                key={sparkleIndex}
                className={styles.sparkle}
                style={
                  {
                    left: `${sparkle.x}%`,
                    top: `${sparkle.y}%`,
                    '--s': `${sparkle.s}em`,
                    animationDelay: `${sparkle.d}ms`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
