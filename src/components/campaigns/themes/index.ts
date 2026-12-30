import styles from './themes.module.css';

/*
 * A campaign's theme: the class that sets its colours (themes.module.css), by its slug. Used by
 * the campaign's page (its colours and section styles), and by the gallery and the page's veil,
 * which show the page's first screen before the page itself (EnterVeil).
 */

const THEMES: Readonly<Record<string, string | undefined>> = {
  kordle: styles.kordle,
  'week-knallers': styles.weekKnallers,
  'summer-pick-n-win': styles.summer,
  'batakaso-prediction': styles.batakaso,
  'fresh-market': styles.freshMarket,
};

/**
 * The theme class of the campaign `slug`. A campaign without one of its own (a new entry in
 * campaigns.ts) gets Week Knallers', so its page still stands: give it a theme.
 */
export function themeFor(slug: string): string {
  return THEMES[slug] ?? styles.weekKnallers ?? '';
}

/**
 * The background of a campaign page's first screen, without its banner: a dark gradient with a
 * glow of the campaign's colour. A class: it needs a theme class on the element or above it.
 */
export const firstScreen: string = styles.firstScreen ?? '';

/** The colours that background is made of, as the theme has them. */
export interface FirstScreenColours {
  /** The glow, as "r g b". */
  glow: string;
  /** The gradient's top and middle, as hex colours. */
  top: string;
  mid: string;
}

/** Reads a campaign's first-screen colours from its theme (the stylesheet is the one source). */
export function firstScreenColours(slug: string): FirstScreenColours {
  const probe = document.createElement('div');
  probe.className = themeFor(slug);
  probe.hidden = true;
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const colours = { glow: read('--hero-glow'), top: read('--hero-top'), mid: read('--hero-mid') };
  probe.remove();
  return colours;
}
