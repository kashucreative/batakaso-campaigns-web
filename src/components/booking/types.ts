import type { RefObject } from 'react';
import type { BookingForm } from './useBookingForm';

/** What the popup's shell (BookingDialog) gives each version of the form. */
export interface BookingVariantProps {
  /** The shared form state (it survives a switch of version). */
  form: BookingForm;
  /** The id of the element that names the dialog; each version renders it. */
  titleId: string;
  /** Says something through the dialog's polite live region. */
  announce: (text: string) => void;
  /** Closes the popup (with its animation). */
  onClose: () => void;
  reducedMotion: boolean;
  /** Goes up by one every time the popup opens (count-ups replay). */
  openId: number;
  /** Whether the popup is open now. */
  isOpen: boolean;
  /** The dialog (confetti goes inside it: a modal dialog is drawn above the page). */
  dialogRef: RefObject<HTMLDialogElement | null>;
}
