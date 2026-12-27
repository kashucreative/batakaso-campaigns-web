/*
 * The booking form's data, its rules and its submission, shared by both versions of the booking
 * popup (src/components/booking). Pure functions, no React.
 *
 * Submissions go to Netlify Forms (the site is a static SPA on Netlify). Netlify only accepts a
 * form it found in the deployed HTML at build time, so `public/__forms.html` holds a hidden copy
 * of this form (name "booking", the same field names); the popup posts to that file.
 *
 * TODO(owner): in the Netlify UI, for this site: enable form detection (Forms), and after the next
 * deploy set up email notifications for the "booking" form (Forms > booking > Form notifications),
 * so every request reaches an inbox. Spam: Netlify drops entries with the honeypot filled
 * (`netlify-honeypot` in __forms.html) and filters the rest.
 * TODO(owner): privacy and consent wording (what we do with the data, how long we keep it, a link
 * to a privacy page) is still a draft; see `booking.direct.form.reassurance` in content/booking.ts.
 */

/** The fields a visitor fills in, in form order. */
export const BOOKING_FIELDS = ['name', 'email', 'phone', 'message'] as const;
export type BookingField = (typeof BOOKING_FIELDS)[number];

/** The honeypot's name: a field people never see (bots fill it in). */
export const BOOKING_HONEYPOT = 'bk_lure';

/** The form's name in Netlify (must match `public/__forms.html`). */
export const BOOKING_FORM_NAME = 'booking';

export type BookingValues = Record<BookingField, string> & { [BOOKING_HONEYPOT]: string };

/** The most characters each field takes (the inputs' `maxLength`; checked again on submit). */
export const BOOKING_MAX_LENGTH = {
  name: 100,
  email: 254,
  /** Room for spaces; the rule below allows 6–20 digits and symbols. */
  phone: 30,
  message: 2000,
} as const satisfies Record<BookingField, number>;

export const BOOKING_REQUIRED = {
  name: true,
  email: true,
  phone: false,
  message: false,
} as const satisfies Record<BookingField, boolean>;

/** What can be wrong with a value (the messages are in src/content/booking.ts). */
export type BookingProblem = 'required' | 'email' | 'phone' | 'tooLong';

export type BookingProblems = Partial<Record<BookingField, BookingProblem>>;

/** A plain sanity check (a real address is confirmed when we reply). */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Digits and + - ( ), 6–20 of them once spaces are taken out. */
const PHONE = /^[\d+()-]{6,20}$/;
const PHONE_MIN_DIGITS = 6;

export function emptyBookingValues(): BookingValues {
  return { name: '', email: '', phone: '', message: '', [BOOKING_HONEYPOT]: '' };
}

/** The problem with one field's value, or null when it is fine. */
export function checkBookingField(field: BookingField, raw: string): BookingProblem | null {
  const value = raw.trim();
  if (value === '') return BOOKING_REQUIRED[field] ? 'required' : null;
  if (value.length > BOOKING_MAX_LENGTH[field]) return 'tooLong';
  if (field === 'email' && !EMAIL.test(value)) return 'email';
  if (field === 'phone') {
    const compact = value.replace(/\s+/g, '');
    const digits = compact.replace(/\D/g, '').length;
    if (!PHONE.test(compact) || digits < PHONE_MIN_DIGITS) return 'phone';
  }
  return null;
}

/** Every field's problem (only the fields that have one). */
export function checkBookingValues(values: BookingValues): BookingProblems {
  const problems: BookingProblems = {};
  for (const field of BOOKING_FIELDS) {
    const problem = checkBookingField(field, values[field]);
    if (problem) problems[field] = problem;
  }
  return problems;
}

/** The values as they are sent: trimmed, and never longer than their field allows. */
export function trimBookingValues(values: BookingValues): BookingValues {
  const trimmed = emptyBookingValues();
  for (const field of BOOKING_FIELDS) trimmed[field] = values[field].trim().slice(0, BOOKING_MAX_LENGTH[field]);
  trimmed[BOOKING_HONEYPOT] = values[BOOKING_HONEYPOT].trim();
  return trimmed;
}

/** How long a simulated submission takes (development, and the honeypot's silent success). */
const SIMULATED_MS = 900;

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** A submission that has not been answered by then fails (ms). */
const SUBMIT_TIMEOUT_MS = 15000;

/**
 * Sends a booking request to Netlify Forms. Resolves when Netlify has it; rejects on a network
 * error or a response that is not OK, so the popup can offer a retry. Never logs the values.
 *
 * - Honeypot filled (a bot): a silent, simulated success, and nothing is sent.
 * - Development (`pnpm dev`): simulated as well (about 900 ms, then success). The Vite dev server
 *   has no Netlify behind it, so a POST would only fail; nothing leaves the browser.
 * - Production builds: a urlencoded POST to `/__forms.html`, the static file Netlify detected the
 *   form in (a real file, so the SPA rewrite in `_redirects` does not apply to it). `vite preview`
 *   has no Netlify either: it answers the POST with the file itself (200), so the popup shows its
 *   success there although nothing is stored. Only a deploy on Netlify really submits.
 */
export async function submitBooking(values: BookingValues): Promise<void> {
  const trimmed = trimBookingValues(values);
  if (trimmed[BOOKING_HONEYPOT] !== '' || !import.meta.env.PROD) {
    await wait(SIMULATED_MS);
    return;
  }
  const response = await fetch('/__forms.html', {
    method: 'POST',
    // A request that hangs fails after a while (the retry message), instead of "Sending…" for good.
    signal: AbortSignal.timeout(SUBMIT_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      'form-name': BOOKING_FORM_NAME,
      name: trimmed.name,
      email: trimmed.email,
      phone: trimmed.phone,
      message: trimmed.message,
      [BOOKING_HONEYPOT]: trimmed[BOOKING_HONEYPOT],
    }).toString(),
  });
  if (!response.ok) throw new Error(`Booking form: the server answered ${response.status}`);
}
