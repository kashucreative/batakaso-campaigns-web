import { createContext, useContext } from 'react';

export interface BookingApi {
  /**
   * Opens the booking popup. `trigger` gets the focus back when it closes (by default, whatever
   * has the focus now).
   */
  open: (options?: { trigger?: HTMLElement | null }) => void;
}

export const BookingContext = createContext<BookingApi | null>(null);

/** The booking popup's controls; needs `BookingProvider` (in SiteLayout) above it. */
export function useBooking(): BookingApi {
  const api = useContext(BookingContext);
  if (!api) throw new Error('useBooking needs a BookingProvider above it (SiteLayout has one).');
  return api;
}
