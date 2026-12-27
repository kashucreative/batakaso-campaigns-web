import { useEffect, useId, useRef, type CSSProperties, type FormEvent } from 'react';
import { booking, firstName } from '../../content/booking';
import { cx } from '../../lib/cx';
import { BOOKING_MAX_LENGTH, BOOKING_REQUIRED, type BookingField } from '../../lib/booking';
import { Button } from '../ui/Button';
import { ArrowRightIcon } from '../ui/icons/ArrowRightIcon';
import styles from './DirectForm.module.css';
import type { BookingVariantProps } from './types';
import type { BookingForm, InputField } from './useBookingForm';
import { useCountUp } from './useCountUp';
import { WithDot } from './WithDot';

const copy = booking.direct;
/** The benefits' number tiles, in GOALS colours (custom properties in the CSS module). */
const BENEFIT_TONES = ['green', 'blue', 'gray'] as const;
/** The example campaign's plays per day, as bar heights (share of the tallest); decorative. */
const BARS = [0.32, 0.38, 0.35, 0.47, 0.44, 0.52, 0.6, 0.56, 0.66, 0.63, 0.74, 0.7, 0.82, 0.9, 1] as const;
/** The dashboard's numbers count up from when the popup opens (ms). */
const COUNT_DELAY = 380;
const COUNT_TIME = 1500;

function Stat({ label, value, suffix, instant }: { label: string; value: number; suffix: string; instant: boolean }) {
  const shown = useCountUp(value, { duration: COUNT_TIME, delay: COUNT_DELAY, instant });
  const text = (number: number) => `${number.toLocaleString('en-US')}${suffix}`;
  return (
    <div className={styles.stat}>
      <dt className={styles.statLabel}>{label}</dt>
      <dd className={styles.statValue}>
        <span aria-hidden="true">{text(shown)}</span>
        <span className="visually-hidden">{text(value)}</span>
      </dd>
    </div>
  );
}

/** "Example campaign": a small live-looking card, a nod to the client portal (placeholder figures). */
function Dashboard({ instant }: { instant: boolean }) {
  const { dashboard } = copy;
  return (
    <div className={cx(styles.dash, styles.reveal)} style={{ '--i': 4 } as CSSProperties} role="group" aria-label={dashboard.groupLabel}>
      <div className={styles.dashHead}>
        <span className={styles.dashLabel}>{dashboard.label}</span>
        <span className={styles.live}>
          <span className={styles.liveDot} aria-hidden="true" />
          {dashboard.live}
        </span>
      </div>
      <dl className={styles.stats}>
        {dashboard.stats.map((stat) => (
          <Stat key={stat.label} label={stat.label} value={stat.value} suffix={stat.suffix} instant={instant} />
        ))}
      </dl>
      <div className={styles.bars} aria-hidden="true">
        {BARS.map((height, index) => (
          <span key={index} className={styles.bar} style={{ '--h': height, '--i': index } as CSSProperties} />
        ))}
      </div>
      <p className={styles.dashNote}>{dashboard.note}</p>
    </div>
  );
}

function TextField({ form, field, index }: { form: BookingForm; field: InputField; index: number }) {
  const problem = form.problems[field];
  return (
    <div className={cx(styles.field, styles[field], styles.reveal)} style={{ '--i': index } as CSSProperties}>
      <label htmlFor={form.fieldId(field)} className={styles.label}>
        {booking.fields[field].label}
        {!BOOKING_REQUIRED[field] && <span className={styles.optional}>{booking.fields.optional}</span>}
      </label>
      <input {...form.inputProps(field)} className={styles.input} placeholder={booking.fields[field].placeholder} />
      {problem && (
        <p id={form.errorId(field)} className={styles.error}>
          {booking.error(field, problem)}
        </p>
      )}
    </div>
  );
}

function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

/**
 * The `direct` version: one screen, split. Left, a dark panel that sells: "Let's make your next
 * campaign playable." (the mint dot), three benefits (sign-ups, first-party data, players who come
 * back with their results in the client portal), a small "Example campaign" card whose numbers
 * count up as the popup opens (placeholders) and the reply promise. Right, the four fields at once
 * (top labels, a quiet mint focus ring), a full-width "Book a meeting" and a reassurance line.
 * Fields are checked on blur and on submit (focus goes to the first with a problem). On success
 * the form gives way to a calm confirmation: a mint check that draws itself, "Thanks, {name}." and
 * what happens next in three steps. One column on narrow screens. Motion is restrained (staggered
 * fades, the count-up); reduced motion: static.
 */
export function DirectForm({ form, titleId, announce, onClose, reducedMotion, openId, isOpen }: BookingVariantProps) {
  const uid = useId();
  const doneTitleRef = useRef<HTMLHeadingElement>(null);
  const success = form.status === 'success';
  const submitting = form.status === 'submitting';
  const name = firstName(form.values.name);

  // Success (when it happens here): the confirmation's heading takes the focus.
  const previousStatus = useRef(form.status);
  useEffect(() => {
    const was = previousStatus.current;
    previousStatus.current = form.status;
    if (form.status !== 'success' || was === 'success') return;
    // Sent after the popup was closed: nothing to show (the popup starts over, BookingDialog).
    if (!isOpen) return;
    doneTitleRef.current?.focus({ preventScroll: true });
    announce(copy.success.announce(firstName(form.values.name)));
    // Runs on a change of status only; the rest is read as it is then.
  }, [form.status]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const outcome = await form.submit();
    if (outcome.kind === 'invalid') document.getElementById(form.fieldId(outcome.field))?.focus();
  };

  const messageProblem = form.problems.message;
  const left = BOOKING_MAX_LENGTH.message - form.values.message.length;
  const showHint = left <= booking.charactersLeftFrom;
  const doneTitleId = `${uid}-done`;

  return (
    <div className={styles.direct}>
      <div className={styles.split}>
        <div className={styles.panel}>
          <div className={styles.panelGlow} aria-hidden="true" />
          <p className={cx(styles.headline, styles.reveal)} style={{ '--i': 0 } as CSSProperties}>
            <WithDot text={copy.headline} />
          </p>
          <ul className={styles.benefits} role="list">
            {copy.benefits.map((benefit, index) => (
              <li
                key={benefit.title}
                className={cx(styles.benefit, styles.reveal)}
                style={{ '--i': index + 1, '--tone': `var(--tone-${BENEFIT_TONES[index] ?? 'green'})` } as CSSProperties}
              >
                <span className={styles.tile} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>
                  <span className={styles.benefitTitle}>{benefit.title}</span>
                  <span className={styles.benefitText}>{benefit.text}</span>
                </span>
              </li>
            ))}
          </ul>
          <Dashboard key={openId} instant={reducedMotion} />
          <p className={cx(styles.promise, styles.reveal)} style={{ '--i': 5 } as CSSProperties}>
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
              <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M10 6v4.2l2.8 1.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {copy.promise}
          </p>
        </div>

        <div className={styles.side}>
          {success ? (
            <div className={styles.done} role="group" aria-labelledby={doneTitleId}>
              <h2 id={titleId} className="visually-hidden">
                {copy.form.title}
              </h2>
              <svg className={styles.check} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
                <circle className={styles.checkRing} cx="32" cy="32" r="29" />
                <path className={styles.checkTick} d="M19.5 33.5l8.2 8.2L45 24.5" />
              </svg>
              <h3 id={doneTitleId} ref={doneTitleRef} tabIndex={-1} className={styles.doneTitle} data-autofocus="">
                <WithDot text={copy.success.title(name)} />
              </h3>
              <p className={styles.doneLead}>{copy.success.lead}</p>
              <ol className={styles.nextSteps} role="list">
                {copy.success.steps.map((text, index) => (
                  <li key={text} className={styles.nextStep} style={{ '--i': index } as CSSProperties}>
                    <span className={styles.nextNumber} aria-hidden="true">
                      {index + 1}
                    </span>
                    {text}
                  </li>
                ))}
              </ol>
              <Button type="button" variant="secondary" className={styles.doneClose} onClick={onClose}>
                {copy.success.close}
              </Button>
            </div>
          ) : (
            <form className={styles.form} noValidate autoComplete="off" data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" onSubmit={onSubmit} aria-labelledby={titleId}>
              <div className={styles.reveal} style={{ '--i': 0 } as CSSProperties}>
                <h2 id={titleId} tabIndex={-1} className={styles.title} data-autofocus="">
                  {copy.form.title}
                </h2>
                <p className={styles.lead}>{copy.form.lead}</p>
              </div>

              {/* The honeypot: hidden from people (and from assistive technology); bots fill it in.
                  A name and label that no browser autofill recognises, and not displayed (autofill
                  skips fields that are not displayed), so a real visitor's autofill can never fill
                  it and get their request silently dropped. */}
              <div className={styles.trap} aria-hidden="true">
                <label>
                  Leave this empty
                  <input type="text" tabIndex={-1} autoComplete="off" {...form.honeypotProps()} />
                </label>
              </div>

              <div className={styles.fields}>
                {(['name', 'email', 'phone'] as const satisfies readonly BookingField[]).map((field, index) => (
                  <TextField key={field} form={form} field={field} index={index + 1} />
                ))}
                <div className={cx(styles.field, styles.message, styles.reveal)} style={{ '--i': 4 } as CSSProperties}>
                  <label htmlFor={form.fieldId('message')} className={styles.label}>
                    {booking.fields.message.label}
                    <span className={styles.optional}>{booking.fields.optional}</span>
                  </label>
                  <textarea
                    {...form.textareaProps(showHint ? form.hintId : undefined)}
                    className={cx(styles.input, styles.textarea)}
                    rows={4}
                    placeholder={booking.fields.message.placeholder}
                  />
                  {messageProblem && (
                    <p id={form.errorId('message')} className={styles.error}>
                      {booking.error('message', messageProblem)}
                    </p>
                  )}
                  {showHint && (
                    <p id={form.hintId} className={styles.hint}>
                      {booking.charactersLeft(left)}
                    </p>
                  )}
                </div>
              </div>

              <div className={styles.reveal} style={{ '--i': 5 } as CSSProperties}>
                {form.status === 'error' && (
                  <p className={styles.submitError} role="alert">
                    {booking.submitError}
                  </p>
                )}
                <Button
                  type="submit"
                  size="lg"
                  icon={submitting ? undefined : <ArrowRightIcon />}
                  className={styles.submit}
                  aria-busy={submitting || undefined}
                  aria-disabled={submitting || undefined}
                >
                  {submitting ? (
                    <span className={styles.busy}>
                      <Spinner />
                      {booking.sending}
                    </span>
                  ) : (
                    copy.form.submit
                  )}
                </Button>
                <p className={styles.reassurance}>{copy.form.reassurance}</p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
