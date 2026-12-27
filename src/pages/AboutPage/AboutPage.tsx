import { useEffect, useId, useState, type PointerEvent } from 'react';
import ground from '../../assets/about/about-ground.webp';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { ABOUT_SCENE, about, type AboutDiscipline } from '../../content/about';
import type { CSSVariables } from '../../lib/cssVars';
import styles from './AboutPage.module.css';

type Key = AboutDiscipline['key'];

/** The entrance waits for the pictures, but not longer than this. */
const PICTURES_WAIT_MS = 1500;

const percent = (value: number) => `${value}%`;

/**
 * /about, after the owner's mock-up (2026-12-26): one dark screen. Left, "About us" and the
 * statement; right, a scene with three objects lying on the table (a compass, a game tile, a
 * chip), each joined by a leader line to what it stands for: Strategy, Creative, Development.
 *
 * Entrance, once, when the pictures are in (`data-on`): the statement comes in word by word, the
 * objects drop onto the table one after another, then each line draws itself from its object and
 * its text follows.
 *
 * Pointing at an object or at its text (or tapping it, or focusing its text with the keyboard)
 * brings that discipline forward: the object lifts over a soft light, its line and title light
 * up, a few words on what it covers come in under its text, and the other two step back. The
 * words are always in the document (only faded out), so a screen reader reads them at any time.
 *
 * Stacked (under 1024 px): the statement, then the three as rows (object, text and the words,
 * all shown). Reduced motion: no entrance and no movement; the words still show on hover.
 */
export function AboutPage() {
  const titleId = useId();
  const [on, setOn] = useState(false);
  // What brings a discipline forward: the mouse over it, keyboard focus in its text, or a tap
  // (which stays until the next tap on it or anywhere else).
  const [hovered, setHovered] = useState<Key | null>(null);
  const [focused, setFocused] = useState<Key | null>(null);
  const [pinned, setPinned] = useState<Key | null>(null);
  const active = hovered ?? focused ?? pinned;

  useEffect(() => {
    const previous = document.title;
    document.title = about.documentTitle;
    return () => {
      document.title = previous;
    };
  }, []);

  // The entrance starts once the objects can be painted (or after a short wait, whichever is
  // first), so they do not pop in halfway through it.
  useEffect(() => {
    let alive = true;
    const start = () => {
      if (alive) setOn(true);
    };
    const pictures = about.disciplines.map((discipline) => {
      const image = new Image();
      image.src = discipline.art.src;
      return image.decode().catch(() => undefined);
    });
    const timeoutId = window.setTimeout(start, PICTURES_WAIT_MS);
    void Promise.all(pictures).then(start);
    return () => {
      alive = false;
      window.clearTimeout(timeoutId);
    };
  }, []);

  // A tap anywhere else lets a tapped discipline go.
  useEffect(() => {
    if (!pinned) return;
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-about-item]')) return;
      setPinned(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [pinned]);

  /** The handlers shared by a discipline's object and its text. */
  const pointer = (key: Key) => ({
    onPointerEnter: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') setHovered(key);
    },
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') setHovered((current) => (current === key ? null : current));
    },
    onPointerUp: (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') setPinned((current) => (current === key ? null : key));
    },
  });

  // The statement's words, line by line, numbered through for the entrance.
  let count = 0;
  const lines = about.title.map((line) => line.split(' ').map((word) => ({ word, at: count++ })));

  return (
    <section className={styles.hero} data-on={on || undefined} aria-labelledby={titleId}>
      <SiteHeader current="/about" className={styles.header} />

      <div className={styles.inner}>
        <div className={styles.frame}>
          <div className={styles.lead}>
            <p className={styles.eyebrow}>{about.eyebrow}</p>
            <span className={styles.rule} aria-hidden="true" />
            <h1 id={titleId} className={styles.title}>
              {lines.map((line, row) => (
                <span key={row} className={styles.line}>
                  {line.map(({ word, at }, index) => (
                    <span key={at} className={styles.word} style={{ '--i': at } as CSSVariables}>
                      {word}
                      {index < line.length - 1 || row < lines.length - 1 ? ' ' : ''}
                    </span>
                  ))}
                </span>
              ))}
            </h1>
          </div>

          <div className={styles.scene} data-active={active ?? undefined}>
            {/* The table: the mock-up's ground without its objects, carried on past its frame. */}
            <div className={styles.ground} aria-hidden="true">
              <img src={ground} alt="" width={1336} height={970} decoding="async" />
            </div>

            <ul className={styles.items} role="list">
            {about.disciplines.map((discipline, index) => {
              const { key, art, label, leader } = discipline;
              const state = active === key ? 'active' : active ? 'dim' : undefined;
              const nameId = `${titleId}-${key}`;
              const [dot, bend, end] = leader;
              return (
                <li
                  key={key}
                  className={styles.item}
                  data-about-item=""
                  data-state={state}
                  style={{ '--n': index } as CSSVariables}
                >
                  <div
                    className={styles.object}
                    aria-hidden="true"
                    style={
                      {
                        '--x': percent(art.left),
                        '--y': percent(art.top),
                        '--w': percent(art.span),
                        aspectRatio: `${art.width} / ${art.height}`,
                      } as CSSVariables
                    }
                  >
                    <span className={styles.drop}>
                      <span className={styles.glow} />
                      <img
                        className={styles.art}
                        src={art.src}
                        alt=""
                        width={art.width}
                        height={art.height}
                        decoding="async"
                        draggable={false}
                      />
                    </span>
                    {/* Where the pointer counts: the object's outline, which stays put while
                        the object lifts (so it does not slip out from under the pointer). */}
                    <span className={styles.hit} style={{ clipPath: discipline.outline }} {...pointer(key)} />
                  </div>

                  <svg
                    className={styles.leader}
                    viewBox={`0 0 ${ABOUT_SCENE.width} ${ABOUT_SCENE.height}`}
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      className={styles.leaderLine}
                      d={`M${dot[0]} ${dot[1]} L${bend[0]} ${bend[1]} L${end[0]} ${end[1]}`}
                      pathLength={1}
                    />
                    <circle className={styles.leaderPulse} cx={dot[0]} cy={dot[1]} r={5.5} />
                    <circle className={styles.leaderDot} cx={dot[0]} cy={dot[1]} r={5.5} />
                  </svg>

                  <div
                    className={styles.label}
                    role="group"
                    aria-labelledby={nameId}
                    tabIndex={0}
                    style={{ '--x': percent(label.left), '--y': percent(label.top) } as CSSVariables}
                    onFocus={() => setFocused(key)}
                    onBlur={() => setFocused((current) => (current === key ? null : current))}
                    {...pointer(key)}
                  >
                    <h2 id={nameId} className={styles.name}>
                      {discipline.title}
                    </h2>
                    <p className={styles.text}>{discipline.text}</p>
                    <ul className={styles.points} role="list">
                      {discipline.points.map((point, at) => (
                        <li key={point} className={styles.point} style={{ '--i': at } as CSSVariables}>
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
