// Only the eager parts: the dialog itself (BookingDialog and the two versions) is a lazy chunk,
// loaded by BookingProvider. Do not export it from here.
export { BookingProvider, type BookingProviderProps } from './BookingProvider';
export { useBooking, type BookingApi } from './bookingContext';
