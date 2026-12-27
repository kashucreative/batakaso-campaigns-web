import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '../../../lib/cx';
import { firstScreen, type FirstScreenColours } from '../themes';
import styles from './EnterVeil.module.css';

/**
 * Entering a campaign from the gallery (owner, 2026-12-23): the gallery's flight ends with the
 * whole screen as the campaign page's background, without its banner (the theme's `firstScreen`),
 * and the campaign page starts as exactly that; the banner then arrives on it. The gallery leaves
 * a note in sessionStorage just before it navigates, with that background's colours;
 * `index.html` reads it before any code arrives and marks `<html>` (`entering`, with the
 * background in `--enter-bg`), so the first paint and the loading screen already show it; this
 * veil, mounted by the campaign page with its theme class (`theme`), covers the page with the
 * same background and then fades away, revealing the header and the banner as it makes
 * its entrance. Without the note, or under reduced motion, nothing happens.
 */
const KEY = 'bk-enter';
/** A note older than this is stale (the navigation never happened). */
const MAX_AGE_MS = 10000;

/** The gallery, just before it navigates: the page it goes to and its first screen's colours. */
export function rememberEntry(href: string, colours: FirstScreenColours): void {
  try {
    const path = new URL(href, window.location.href).pathname;
    sessionStorage.setItem(KEY, JSON.stringify({ path, glow: colours.glow, top: colours.top, mid: colours.mid, t: Date.now() }));
  } catch {
    // Storage blocked: the page simply opens without the veil.
  }
}

/** Back in the gallery without having left (bfcache), or once the veil has played. */
export function forgetEntry(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
  document.documentElement.classList.remove('entering');
}

/** True when `index.html` marked this page as entered from the gallery (and the note is fresh). */
function entering(): boolean {
  if (!document.documentElement.classList.contains('entering')) return false;
  try {
    const note = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { path?: string; t?: number } | null;
    return !!note && note.path === window.location.pathname && Date.now() - (note.t ?? 0) < MAX_AGE_MS;
  } catch {
    return false;
  }
}

export function EnterVeil({ theme }: { theme: string }) {
  const [phase, setPhase] = useState<'off' | 'on' | 'out'>(() => (entering() ? 'on' : 'off'));

  useEffect(() => {
    if (phase !== 'on') {
      if (phase === 'off') document.documentElement.classList.remove('entering');
      return;
    }
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Already gone.
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('off');
      return;
    }
    // Two frames: the veil is painted over the page first, then fades away.
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setPhase('out'));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [phase]);

  // Removed when it has faded away (or after a while, should the transition not report).
  useEffect(() => {
    if (phase !== 'out') return;
    const id = window.setTimeout(() => setPhase('off'), 1200);
    return () => window.clearTimeout(id);
  }, [phase]);

  if (phase === 'off') return null;
  // In `<body>`, not in the page: the page is a size container, which in some browsers makes it
  // the box a fixed element is placed in, and the veil must cover the screen, not the page.
  return createPortal(
    <div
      className={cx(styles.veil, firstScreen, theme, phase === 'out' && styles.out)}
      aria-hidden="true"
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === 'opacity') setPhase('off');
      }}
    />,
    document.body,
  );
}
