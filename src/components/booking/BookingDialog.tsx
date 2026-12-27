import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type AnimationEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { booking, defaultBookingVariant, type BookingVariant } from '../../content/booking';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cx } from '../../lib/cx';
import styles from './BookingDialog.module.css';
import { DirectForm } from './DirectForm';
import { GameForm } from './GameForm';
import { useBookingForm } from './useBookingForm';

/** Closing waits for the card's exit animation; this long at most (ms). */
const CLOSE_FALLBACK_MS = 500;

type Phase = 'closed' | 'open' | 'closing';

const VARIANTS = ['game', 'direct'] as const satisfies readonly BookingVariant[];

export interface BookingDialogProps {
  /** Asked open by BookingProvider; the dialog says when it has fully closed (`onClosed`). */
  open: boolean;
  /** The version asked for in the address (`?booking=`), or null for the default. */
  requestedVariant: BookingVariant | null;
  onClosed: () => void;
}

/**
 * The booking popup's shell (a lazy chunk, loaded by BookingProvider): a native modal <dialog>
 * (showModal: the page behind is inert, focus stays inside, Esc closes) holding one card, the
 * `game` or the `direct` version of the form, over a dimmed page with a soft mint glow. Opens and
 * closes with an animation (closing: the card's exit, then `dialog.close()`); under reduced
 * motion a plain fade. Closes with the close button, Esc, or a click on the dimmed page around the
 * card (a press that starts and ends there, so a text selection dragged out of a field never
 * closes it). The page does not scroll while it is open (with the scrollbar's room kept, so
 * nothing moves). One form state for both versions: switching keeps what was typed; after a
 * successful request, closing empties the form for next time.
 */
export function BookingDialog({ open, requestedVariant, onClosed }: BookingDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reducedMotion = usePrefersReducedMotion();
  const form = useBookingForm();

  const [phase, setPhaseState] = useState<Phase>('closed');
  const phaseRef = useRef<Phase>('closed');
  const setPhase = (next: Phase) => {
    phaseRef.current = next;
    setPhaseState(next);
  };
  /** TODO(owner): remove once a version is chosen (with the switch below). */
  const [variant, setVariant] = useState<BookingVariant>(requestedVariant ?? defaultBookingVariant);
  const [openId, setOpenId] = useState(0);
  /** A new form session after a successful request (the versions start over). */
  const [session, setSession] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const closeTimer = useRef(0);
  const announceFrame = useRef(0);
  const pressOnBackdrop = useRef(false);

  const statusRef = useRef(form.status);
  useEffect(() => {
    statusRef.current = form.status;
  }, [form.status]);

  // A request that succeeds after the popup was closed (closed while sending): the next opening
  // starts over with an empty form, as after any success.
  useEffect(() => {
    if (form.status !== 'success' || phaseRef.current !== 'closed') return;
    form.reset();
    setSession((value) => value + 1);
  }, [form, form.status]);

  const announce = useCallback((text: string) => {
    // Cleared first, so the same words are announced again.
    setAnnouncement('');
    cancelAnimationFrame(announceFrame.current);
    announceFrame.current = requestAnimationFrame(() => setAnnouncement(text));
  }, []);

  const finish = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    if (phaseRef.current === 'closed') return;
    const dialog = dialogRef.current;
    phaseRef.current = 'closed';
    setPhaseState('closed');
    if (dialog?.open) dialog.close();
    setAnnouncement('');
    if (statusRef.current === 'success') {
      form.reset();
      setSession((value) => value + 1);
    }
    onClosed();
  }, [form, onClosed]);

  const requestClose = useCallback(() => {
    if (phaseRef.current !== 'open') return;
    setPhase('closing');
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(finish, CLOSE_FALLBACK_MS);
  }, [finish]);

  // Opened by the provider: show it modal (before it is painted, so the entrance starts on its
  // first frame), and focus the version's first stop.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog || dialog.open) return;
    dialog.showModal();
    setPhase('open');
    setOpenId((value) => value + 1);
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  }, [open]);

  // No page scroll while open; the scrollbar's room is kept (classic scrollbars), so nothing moves.
  const locked = phase !== 'closed';
  useEffect(() => {
    if (!locked) return;
    const html = document.documentElement;
    const previous = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
    if (window.innerWidth > html.clientWidth) html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = previous.overflow;
      html.style.scrollbarGutter = previous.gutter;
    };
  }, [locked]);

  useEffect(
    () => () => {
      window.clearTimeout(closeTimer.current);
      cancelAnimationFrame(announceFrame.current);
    },
    [],
  );

  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (phaseRef.current === 'closing' && event.target === event.currentTarget) finish();
  };

  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
    pressOnBackdrop.current = event.target === event.currentTarget;
  };

  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    const fromBackdrop = pressOnBackdrop.current;
    pressOnBackdrop.current = false;
    if (fromBackdrop && event.target === event.currentTarget) requestClose();
  };

  const Version = variant === 'game' ? GameForm : DirectForm;

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-phase={phase}
      data-variant={variant}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Esc: animate out first.
        event.preventDefault();
        requestClose();
      }}
      // Closed some other way (a second Esc the browser does not let us hold up): tidy up.
      onClose={finish}
      onPointerDown={onPointerDown}
      onClick={onBackdropClick}
    >
      <div
        ref={cardRef}
        className={cx(styles.card, variant === 'game' ? styles.gameCard : styles.directCard)}
        onAnimationEnd={onAnimationEnd}
      >
        {/* TODO(owner): remove once a version is chosen. A temporary switch to compare the two
            versions in place (what was typed is kept). */}
        <div className={styles.switcher} role="group" aria-label={booking.switcher.group}>
          <span className={styles.switcherLabel} aria-hidden="true">
            {booking.switcher.label}
          </span>
          {VARIANTS.map((name) => (
            <button
              key={name}
              type="button"
              className={styles.switcherOption}
              aria-pressed={variant === name}
              onClick={(event) => {
                // The other version unmounts with whatever had the focus; keep it on the switch
                // (Safari does not focus a clicked button).
                event.currentTarget.focus();
                setVariant(name);
              }}
            >
              {booking.switcher[name]}
            </button>
          ))}
        </div>

        <button type="button" className={styles.close} aria-label={booking.close} onClick={requestClose}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
            <path d="M5 5l10 10M15 5 5 15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>

        <Version
          key={`${variant}-${session}`}
          form={form}
          titleId={titleId}
          announce={announce}
          onClose={requestClose}
          reducedMotion={reducedMotion}
          openId={openId}
          isOpen={phase === 'open'}
          dialogRef={dialogRef}
        />
      </div>

      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </dialog>
  );
}
