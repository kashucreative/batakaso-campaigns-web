import { useId, useRef, type ReactNode } from 'react';
import blank from '../../../assets/campaigns/idea-sketch-blank.webp';
import { useRevealOnce } from '../../../hooks/useRevealOnce';
import type { CSSVariables } from '../../../lib/cssVars';
import { cx } from '../../../lib/cx';
import page from '../IdeaSketch.module.css';
import styles from './kits.module.css';

/*
 * The Idea's sketch for the campaigns that have no drawing of the owner's (Week Knallers has
 * one: IdeaSketch.tsx): the same blank notebook, and over it an SVG the idea is drawn on, line by
 * line, the first time it is seen. Each line is a path that draws itself from its start (`Ink`);
 * each word fades in (`Word`). A slight wobble (an SVG filter) makes the lines look drawn by
 * hand. The pencil's colours are the campaign's (`--pen`, `--pen-2`). Decorative: the copy beside
 * it says it. Reduced motion: the finished drawing.
 *
 * TODO(owner): these are stand-ins drawn in code; replace each with your own sketch (as for
 * Week Knallers) when there is one.
 */

/** The picture's size (idea-sketch-blank.webp). */
const WIDTH = 1052;
const HEIGHT = 748;

/**
 * The notebook's two pages as coordinate systems (the picture is taken at an angle): draw inside
 * `<g transform={LEFT_PAGE}>` on about 390 x 590 (its bottom left is under the sticky note and
 * the pencil: keep clear below y = 380 for x < 200, and below y = 470), and inside
 * `<g transform={RIGHT_PAGE}>` on about 480 x 590.
 */
export const LEFT_PAGE = 'matrix(1 -0.102 0.14 1 44 104)';
export const RIGHT_PAGE = 'matrix(1 -0.1146 0.1597 1 436 64)';

type Tone = 'pen' | 'pen2';

/** A drawn line: starts at `at` ms after the sketch is seen and takes `ms`. */
export function Ink({ d, at, ms = 420, tone, bold = false }: { d: string; at: number; ms?: number; tone?: Tone; bold?: boolean }) {
  return (
    <path
      className={cx(styles.ink, tone && styles[tone], bold && styles.inkBold)}
      d={d}
      pathLength={1}
      style={{ '--at': `${at}ms`, '--ms': `${ms}ms` } as CSSVariables}
    />
  );
}

/** A handwritten word, appearing at `at` ms. */
export function Word({
  x,
  y,
  at,
  size = 26,
  rotate = 0,
  tone,
  w,
  children,
}: {
  x: number;
  y: number;
  at: number;
  size?: number;
  rotate?: number;
  tone?: Tone;
  /**
   * The word's width as drawn in the handwriting face the sketch was laid out in (Segoe Print).
   * Another face (the fallbacks on a Mac or a phone) is fitted to it, so a word never outgrows
   * the line or box drawn for it.
   */
  w?: number;
  children: ReactNode;
}) {
  return (
    <text
      className={cx(styles.word, tone && styles[`${tone}Word`])}
      x={x}
      y={y}
      fontSize={size}
      textLength={w}
      lengthAdjust={w ? 'spacingAndGlyphs' : undefined}
      transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
      style={{ '--at': `${at}ms` } as CSSVariables}
    >
      {children}
    </text>
  );
}

/** A coloured-in square (a crayon's fill), appearing at `at` ms. */
export function Fill({ x, y, size, at, tone }: { x: number; y: number; size: number; at: number; tone: Tone | 'grey' }) {
  return (
    <rect
      className={cx(styles.fill, styles[`${tone}Fill`])}
      x={x}
      y={y}
      width={size}
      height={size}
      rx={size * 0.14}
      style={{ '--at': `${at}ms` } as CSSVariables}
    />
  );
}

/** `n` boxes in a row, as one path (drawn one after the other). */
export function boxes(x: number, y: number, size: number, gap: number, n: number): string {
  return Array.from({ length: n }, (_, i) => `M${x + i * (size + gap)} ${y}h${size}v${size}h${-size}z`).join('');
}

/** A rectangle with rounded corners. */
export function roundRect(x: number, y: number, w: number, h: number, r: number): string {
  return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
}

/** A circle, drawn from its right. */
export function circle(cx0: number, cy0: number, r: number): string {
  return `M${cx0 + r} ${cy0}a${r} ${r} 0 1 1 ${-2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0`;
}

/** A star with `points` points. */
export function star(cx0: number, cy0: number, outer: number, inner: number, points = 5): string {
  return `${Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    return `${i === 0 ? 'M' : 'L'}${(cx0 + r * Math.cos(a)).toFixed(1)} ${(cy0 + r * Math.sin(a)).toFixed(1)}`;
  }).join('')}z`;
}

/** A cup with two handles on a foot, about 60 wide and 80 high, centred on (cx0, cy0). */
export function trophy(cx0: number, cy0: number): string {
  return (
    `M${cx0 - 26} ${cy0 - 36}h52v16c0 26-11 38-26 40c-15-2-26-14-26-40z` +
    `M${cx0 - 26} ${cy0 - 28}c-18 0-18 26 3 28M${cx0 + 26} ${cy0 - 28}c18 0 18 26-3 28` +
    `M${cx0} ${cy0 + 20}v16M${cx0 - 18} ${cy0 + 38}h36`
  );
}

/** A phone's outline, 196 x 366 from (x, y), with a line for its speaker. */
export function phone(x: number, y: number): string {
  return `${roundRect(x, y, 196, 366, 22)}M${x + 78} ${y + 18}h40`;
}

/** An arrow along a curve, with its head (`head`: the two barbs, from the tip). */
export function Arrow({ d, head, at, tone = 'pen' }: { d: string; head: string; at: number; tone?: Tone }) {
  return (
    <>
      <Ink d={d} at={at} ms={380} tone={tone} bold />
      <Ink d={head} at={at + 340} ms={160} tone={tone} bold />
    </>
  );
}

export function DrawnSketch({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useRevealOnce(ref, { rootMargin: '0px 0px -25% 0px' });
  const rough = `${useId()}-rough`;
  return (
    <div ref={ref} className={cx(page.sketch, className)} data-drawn={on} aria-hidden="true">
      {/* Its own frame, so padding given to the sketch from outside never shifts the drawing
          off the page under it. */}
      <div className={page.frame}>
        <img className={page.page} src={blank} alt="" width={WIDTH} height={HEIGHT} loading="lazy" decoding="async" />
        <svg className={cx(page.ink, styles.sketchInk)} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} focusable="false">
          <defs>
            <filter id={rough} x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.4" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
          <g filter={`url(#${rough})`}>{children}</g>
        </svg>
      </div>
    </div>
  );
}
