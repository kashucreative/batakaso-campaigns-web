/*
 * How visitors get in touch, shared by every section that links to it.
 */

/**
 * Where every "Book a meeting" button and link goes. The hash opens the booking popup: a click
 * listener in BookingProvider (src/components/booking, mounted in SiteLayout) takes every click on
 * a link to it, on any page, and a page loaded with it opens the popup too. Without JavaScript it
 * stays a plain in-page hash. Changing it changes which links open the popup.
 */
export const bookingHref = '#book-a-meeting';
