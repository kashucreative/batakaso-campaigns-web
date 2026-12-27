import { useEffect, useState } from 'react';

/**
 * Resolves to true once `font` (a CSS font shorthand, e.g. `800 1em "Plus Jakarta Sans"`)
 * has loaded, or after `timeoutMs` so the UI never waits on a slow or failed font.
 */
export function useFontsReady(font: string, timeoutMs = 1200): boolean {
  const [ready, setReady] = useState(() => document.fonts.check(font));

  useEffect(() => {
    if (ready) return;

    let active = true;
    const markReady = () => {
      if (active) setReady(true);
    };
    const timeoutId = window.setTimeout(markReady, timeoutMs);
    document.fonts.load(font).then(markReady, markReady);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [font, timeoutMs, ready]);

  return ready;
}
