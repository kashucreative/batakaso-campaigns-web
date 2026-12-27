import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import type { BookingVariant } from '../../content/booking';
import { bookingHref } from '../../content/contact';
import { BookingContext, type BookingApi } from './bookingContext';
import type { BookingDialogProps } from './BookingDialog';

/** The booking links' hash (`bookingHref`, '#book-a-meeting'). */
const BOOKING_HASH = bookingHref;
/** Every booking link on the site: '#book-a-meeting', '/#book-a-meeting', … */
const LINK_SELECTOR = `a[href$="${BOOKING_HASH}"]`;
/** The dialog's code is fetched this long after the page has loaded (ms), when the browser is idle. */
const IDLE_PRELOAD_AFTER = 2500;

type DialogModule = typeof import('./BookingDialog');

let dialogModule: Promise<DialogModule> | null = null;

/** The dialog's chunk, fetched once (a failed fetch may be tried again). */
function loadDialog(): Promise<DialogModule> {
  dialogModule ??= import('./BookingDialog').catch((error: unknown) => {
    dialogModule = null;
    throw error;
  });
  return dialogModule;
}

const preload = () => {
  loadDialog().catch(() => undefined);
};

/** A same-site link to the booking hash, on any page (the provider is on every page). */
function bookingLink(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  const link = target.closest(LINK_SELECTOR);
  if (!(link instanceof HTMLAnchorElement)) return null;
  return link.hash === BOOKING_HASH && link.origin === window.location.origin ? link : null;
}

/**
 * `?booking=direct` or `?booking=game` picks the version a page view starts on (null: the default,
 * which the dialog's chunk knows; only types come from the booking copy here, so it stays lazy).
 */
function variantFromUrl(): BookingVariant | null {
  const value = new URLSearchParams(window.location.search).get('booking');
  return value === 'direct' || value === 'game' ? value : null;
}

export interface BookingProviderProps {
  children: ReactNode;
}

/**
 * The booking popup's host, in SiteLayout. Every link to `bookingHref` ('#book-a-meeting') opens
 * the popup, without any change to the links: one click listener on the document (capture phase)
 * takes the click, so the hash never lands in the address bar. Modified clicks (new tab or window)
 * are left alone; the new page opens the popup itself. A page that loads with the hash (a deep
 * link) or reaches it later opens the popup too, and the hash is taken off the address. Without
 * JavaScript the links stay plain in-page hashes.
 *
 * The dialog's code is a lazy chunk: fetched when a booking link is hovered or focused, a little
 * after the page has loaded (when idle), or at the latest when the popup is asked for. Once
 * opened, the dialog stays mounted (closed), so what the visitor typed is still there next time.
 * `useBooking().open()` opens it from code.
 */
export function BookingProvider({ children }: BookingProviderProps) {
  const [Dialog, setDialog] = useState<ComponentType<BookingDialogProps> | null>(null);
  const [wanted, setWanted] = useState(false);
  const wantedRef = useRef(false);
  const [requestedVariant] = useState(variantFromUrl);
  /** Gets the focus back when the popup closes. */
  const triggerRef = useRef<HTMLElement | null>(null);

  const open = useCallback((trigger?: HTMLElement | null) => {
    // Already open (a hash change, a second call): keep the trigger that opened it, so the focus
    // goes back there on close (not to an element inside the closed popup).
    if (wantedRef.current) return;
    wantedRef.current = true;
    const active = document.activeElement;
    triggerRef.current = trigger ?? (active instanceof HTMLElement && active !== document.body ? active : null);
    setWanted(true);
    loadDialog().then(
      (module) => setDialog(() => module.BookingDialog),
      // The chunk could not be fetched (offline): stay on the page; the next click tries again.
      () => {
        wantedRef.current = false;
        setWanted(false);
      },
    );
  }, []);

  const handleClosed = useCallback(() => {
    wantedRef.current = false;
    setWanted(false);
    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }, []);

  // Clicks on booking links open the popup; hovering or focusing one fetches its code.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = bookingLink(event.target);
      if (!link) return;
      event.preventDefault();
      open(link);
    };
    const onHint = (event: Event) => {
      if (bookingLink(event.target)) preload();
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerover', onHint, { capture: true, passive: true });
    document.addEventListener('focusin', onHint, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerover', onHint, true);
      document.removeEventListener('focusin', onHint, true);
    };
  }, [open]);

  // Deep links: the page loads with (or later reaches) '#book-a-meeting'.
  useEffect(() => {
    const fromHash = () => {
      if (window.location.hash !== BOOKING_HASH) return;
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
      open(null);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [open]);

  // Fetch the dialog's code once the page has settled, so the first click opens it at once.
  useEffect(() => {
    let idleId = 0;
    const timeoutId = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') idleId = window.requestIdleCallback(preload, { timeout: 3000 });
      else preload();
    }, IDLE_PRELOAD_AFTER);
    return () => {
      window.clearTimeout(timeoutId);
      if (idleId && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleId);
    };
  }, []);

  const api = useMemo<BookingApi>(() => ({ open: (options) => open(options?.trigger ?? null) }), [open]);

  return (
    <BookingContext value={api}>
      {children}
      {Dialog && <Dialog open={wanted} requestedVariant={requestedVariant} onClosed={handleClosed} />}
    </BookingContext>
  );
}
