import { useEffect, useRef } from 'react';
import blank from '../../assets/campaigns/idea-sketch-blank.webp';
import ink from '../../assets/campaigns/idea-sketch-ink.webp';
import timing from '../../assets/campaigns/idea-sketch-time.png';
import { useRevealOnce } from '../../hooks/useRevealOnce';
import { cx } from '../../lib/cx';
import styles from './IdeaSketch.module.css';

/** The pictures' size (the owner's mockup, cropped to the notebook, the sticky note and pencil, with
 * 44 px added below it in which the notebook's shadow fades out, owner: no hard edge). */
const WIDTH = 1052;
const HEIGHT = 748;
/** The pause after the sketch comes into view, before the first stroke (ms): the drawing starts
 * together with the copy beside it (owner). */
const START = 150;
/** How long the drawing takes as worked out in `idea-sketch-time.png` (ms), and how long it takes
 * on the page (owner: faster). */
const RECORDED_MS = 4600;
const DRAW_MS = 2600;

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

function pixels(image: HTMLImageElement): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('IdeaSketch: no 2D canvas');
  context.drawImage(image, 0, 0, WIDTH, HEIGHT);
  return context.getImageData(0, 0, WIDTH, HEIGHT).data;
}

/**
 * The Week Knallers page's "The Idea": the owner's mockup of the idea sketched in a notebook,
 * drawn while you watch, the first time it is seen (owner: exactly like the mockup, only drawn).
 * Underneath lies the same notebook with nothing drawn on it yet (`idea-sketch-blank.webp`, made
 * from the mockup: the drawing taken off the paper; the sticky note, the pencil and the grid
 * kept). The drawing itself (`idea-sketch-ink.webp`, the mockup's drawn pixels) is put down on a
 * canvas stroke by stroke, as with a pen: `idea-sketch-time.png` holds, for every drawn pixel,
 * the moment it appears (ms, in its red and green), worked out from the mockup: each stroke
 * grows along its own path from one end, the strokes in reading order, the parts one after the
 * other (the flyer, "Weekly specials", the arrow, the phone, the points, the leaderboard, the
 * prizes); played in about 2.6 s, starting as the copy beside it comes in. Decorative (the copy beside it says it). Reduced motion: the
 * finished drawing.
 */
export function IdeaSketch({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const on = useRevealOnce(ref, { rootMargin: '0px 0px -25% 0px' });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!on || !canvas || !context) return;
    let cancelled = false;
    let frame = 0;

    // Never an empty notebook: if the timing cannot be read, the finished drawing at once.
    const inkLoaded = load(ink);
    const timeLoaded = load(timing).catch(() => null);
    void Promise.all([inkLoaded, timeLoaded]).then(([inkImage, timeImage]) => {
      if (cancelled) return;
      if (!timeImage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        context.drawImage(inkImage, 0, 0, WIDTH, HEIGHT);
        return;
      }
      const colour = pixels(inkImage);
      const time = pixels(timeImage);
      // The drawn pixels, in the order they appear.
      const order: number[] = [];
      for (let i = 0; i < WIDTH * HEIGHT; i += 1) if ((colour[i * 4 + 3] ?? 0) > 0) order.push(i);
      const at = new Float32Array(WIDTH * HEIGHT);
      const speed = DRAW_MS / RECORDED_MS;
      for (const i of order) at[i] = ((time[i * 4] ?? 0) * 256 + (time[i * 4 + 1] ?? 0)) * speed;
      order.sort((p, q) => (at[p] ?? 0) - (at[q] ?? 0));

      const out = context.createImageData(WIDTH, HEIGHT);
      const data = out.data;
      let next = 0;
      let started = -1;
      const step = (now: number) => {
        if (cancelled) return;
        if (started < 0) started = now;
        const elapsed = now - started - START;
        // Put down every pixel whose moment has come; redraw only the box round them.
        let x0 = WIDTH;
        let y0 = HEIGHT;
        let x1 = -1;
        let y1 = -1;
        while (next < order.length && (at[order[next] ?? 0] ?? 0) <= elapsed) {
          const i = order[next] ?? 0;
          const o = i * 4;
          data[o] = colour[o] ?? 0;
          data[o + 1] = colour[o + 1] ?? 0;
          data[o + 2] = colour[o + 2] ?? 0;
          data[o + 3] = colour[o + 3] ?? 0;
          const x = i % WIDTH;
          const y = (i - x) / WIDTH;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          next += 1;
        }
        if (x1 >= 0) context.putImageData(out, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
        if (next < order.length) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, () => {
      // The drawing itself could not be loaded: the blank notebook stays (decorative).
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [on]);

  return (
    <div ref={ref} className={cx(styles.sketch, className)} aria-hidden="true">
      {/* Its own frame, so padding given to the sketch from outside never shifts the drawing
          off the page under it. */}
      <div className={styles.frame}>
        <img className={styles.page} src={blank} alt="" width={WIDTH} height={HEIGHT} loading="lazy" decoding="async" />
        <canvas ref={canvasRef} className={styles.ink} width={WIDTH} height={HEIGHT} />
      </div>
    </div>
  );
}
