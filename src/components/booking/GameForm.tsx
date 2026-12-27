import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react';
import { booking, firstName } from '../../content/booking';
import { burstConfetti } from '../../lib/confettiBurst';
import { cx } from '../../lib/cx';
import { BOOKING_FIELDS, BOOKING_MAX_LENGTH, BOOKING_REQUIRED, type BookingField } from '../../lib/booking';
import { Button } from '../ui/Button';
import { ArrowRightIcon } from '../ui/icons/ArrowRightIcon';
import styles from './GameForm.module.css';
import type { BookingVariantProps } from './types';
import { useCountUp } from './useCountUp';
import { WithDot } from './WithDot';

const copy = booking.game;
/** One level per field; the step after the last level is the summary ("Your entry"). */
const LEVELS = BOOKING_FIELDS.length;
const SUMMARY = LEVELS;
/** Each level's segment lights in a GOALS colour (custom properties in the CSS module). */
const SEGMENT_TONES = ['green', 'blue', 'gray', 'mint'] as const;
/** How long a "+250" floats (ms) and an achievement toast shows (ms); keep in step with the CSS. */
const POP_MS = 1000;
const TOAST_MS = 2600;
/** The win's confetti: the brand's colours, as in the Pick a box game (on dark here, so white too). */
const CONFETTI_COLOURS = ['#2bc48a', '#5df9c0', '#1a73e8', '#e6e9ec', '#ffffff'] as const;
/** A wrong answer shakes the field (Web Animations; not under reduced motion). */
const SHAKE: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-9px)' },
  { transform: 'translateX(7px)' },
  { transform: 'translateX(-4px)' },
  { transform: 'translateX(2px)' },
  { transform: 'translateX(0)' },
];

if (SEGMENT_TONES.length !== LEVELS) throw new Error(`GameForm: ${LEVELS} levels need ${LEVELS} segment colours.`);

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** The line with the visitor's first name picked out in mint. */
function Personal({ text, name }: { text: string; name: string }) {
  const at = name ? text.indexOf(name) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span className={styles.name}>{name}</span>
      {text.slice(at + name.length)}
    </>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true" focusable="false">
      <path
        d="M10 1.8l2.3 5.1 5.6.6-4.2 3.8 1.2 5.5L10 14l-4.9 2.8 1.2-5.5-4.2-3.8 5.6-.6z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Spinner() {
  return <span className={styles.spinner} aria-hidden="true" />;
}

/**
 * The `game` version: "This form plays like our games do". One question per level (name, email,
 * phone, message; the question is the field's visible label), a HUD with the level, a segmented
 * progress bar (each segment lights in a GOALS colour as its level is cleared) and a score that
 * ticks up: +250 for each level cleared with an answer, with an achievement toast tied to what our
 * games bring a brand (sign-ups, first-party data, insight). Enter or Next advances (the answer is
 * checked first: a wrong one shakes the field and says why), Back goes back, phone and message can
 * be skipped; in the message, Enter is a new line and Ctrl/Cmd + Enter continues, and quick-pick
 * chips (the benefits we sell) add or remove a line. Later questions use the visitor's first name.
 * Then "Your entry." (a summary with Edit links) and a big mint "Book my meeting"; on success a win
 * screen ("Meeting unlocked." with the mint dot), the final score with a +1,000 bonus, and
 * confetti over the popup.
 *
 * Accessibility: each level is a group named "Level n of 4"; focus moves to each new level's field
 * (to the claim button on the summary, to the win's heading on success); a polite live region (the
 * shell's) announces level changes, achievements and the win. Reduced motion: no slides, pops,
 * shakes or confetti; levels swap instantly.
 */
export function GameForm({ form, titleId, announce, onClose, reducedMotion, isOpen, dialogRef }: BookingVariantProps) {
  const uid = useId();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  /** A level has changed since this version was shown (only then do levels slide in). */
  const [moved, setMoved] = useState(false);
  /** The levels cleared with an answer (they score). */
  const [cleared, setCleared] = useState<ReadonlySet<BookingField>>(() =>
    form.status === 'success' ? new Set(BOOKING_FIELDS.filter((field) => form.values[field].trim() !== '')) : new Set(),
  );
  const [pops, setPops] = useState<{ id: number; text: string }[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const winTitleRef = useRef<HTMLHeadingElement>(null);
  const counter = useRef(0);
  const timers = useRef(new Set<number>());
  const stopConfetti = useRef<(() => void) | null>(null);

  const won = form.status === 'success';
  const submitting = form.status === 'submitting';
  const name = firstName(form.values.name);
  const score = cleared.size * copy.stepPoints + (won ? copy.bonusPoints : 0);
  const shownScore = useCountUp(score, { duration: 650, instant: reducedMotion });

  const later = (callback: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      callback();
    }, ms);
    timers.current.add(id);
  };

  // Nothing left running on unmount (a switch of version, a new session).
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((id) => window.clearTimeout(id));
      pending.clear();
      stopConfetti.current?.();
    };
  }, []);

  // The confetti stops when the popup closes.
  useEffect(() => {
    if (!isOpen) {
      stopConfetti.current?.();
      stopConfetti.current = null;
    }
  }, [isOpen]);

  const pop = (text: string) => {
    if (reducedMotion) return;
    counter.current += 1;
    const id = counter.current;
    setPops((current) => [...current, { id, text }]);
    later(() => setPops((current) => current.filter((item) => item.id !== id)), POP_MS);
  };

  const showToast = (text: string) => {
    counter.current += 1;
    const id = counter.current;
    setToast({ id, text });
    later(() => setToast((current) => (current?.id === id ? null : current)), TOAST_MS);
  };

  // Focus follows the game: each new level's field, the claim button on the summary.
  useEffect(() => {
    if (!moved) return;
    stageRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  }, [step, moved]);

  // The win (only when it happens here, not when switching to this version after it).
  const previousStatus = useRef(form.status);
  useEffect(() => {
    const was = previousStatus.current;
    previousStatus.current = form.status;
    if (form.status !== 'success' || was === 'success') return;
    // Sent after the popup was closed: no win screen, focus or confetti behind a closed popup
    // (the popup starts over, BookingDialog).
    if (!isOpen) return;
    winTitleRef.current?.focus({ preventScroll: true });
    announce(copy.announce.success(cleared.size * copy.stepPoints + copy.bonusPoints));
    pop(`+${copy.bonusPoints.toLocaleString('en-US')}`);
    if (reducedMotion) return;
    const title = winTitleRef.current?.getBoundingClientRect();
    stopConfetti.current?.();
    stopConfetti.current = burstConfetti(
      title ? { x: title.left + title.width / 2, y: title.top + title.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 },
      CONFETTI_COLOURS,
      { count: 140, power: 0.8, parent: dialogRef.current ?? undefined },
    );
    // Runs on a change of status only; the rest is read as it is then.
  }, [form.status]);

  const levelText = (index: number) => (index < LEVELS ? copy.level(index + 1, LEVELS) : copy.finalLevel);

  const goTo = (next: number, way: 'forward' | 'back', achievement?: string) => {
    setDirection(way);
    setStep(next);
    setMoved(true);
    announce(
      next >= SUMMARY
        ? copy.announce.step(copy.announce.summary, achievement, copy.stepPoints)
        : copy.announce.step(levelText(next), achievement, copy.stepPoints),
    );
  };

  const shake = () => {
    if (reducedMotion) return;
    fieldRef.current?.animate?.(SHAKE, { duration: 380, easing: 'ease-out' });
  };

  const advance = (skip = false) => {
    const field = BOOKING_FIELDS[step];
    if (!field) return;
    if (skip) form.setValue(field, '');
    else if (!form.validate(field)) {
      shake();
      document.getElementById(form.fieldId(field))?.focus({ preventScroll: true });
      return;
    }
    const answered = !skip && form.values[field].trim() !== '';
    let achievement: string | undefined;
    if (answered && !cleared.has(field)) {
      achievement = copy.steps[field].achievement;
      setCleared((current) => new Set(current).add(field));
      pop(`+${copy.stepPoints}`);
      showToast(achievement);
    } else if (!answered && cleared.has(field)) {
      setCleared((current) => {
        const next = new Set(current);
        next.delete(field);
        return next;
      });
    }
    goTo(step + 1, 'forward', achievement);
  };

  const claim = async () => {
    const outcome = await form.submit();
    if (outcome.kind === 'invalid') goTo(BOOKING_FIELDS.indexOf(outcome.field), 'back');
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < SUMMARY) advance();
    else void claim();
  };

  const onMessageKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      advance();
    }
  };

  const messageLines = form.values.message.split('\n').map((line) => line.trim());
  const toggleChip = (chip: string) => {
    const current = form.values.message;
    if (messageLines.includes(chip)) {
      form.setValue('message', current.split('\n').filter((line) => line.trim() !== chip).join('\n'));
      return;
    }
    const base = current.trimEnd();
    const next = base ? `${base}\n${chip}` : chip;
    if (next.length <= BOOKING_MAX_LENGTH.message) form.setValue('message', next);
  };

  const done = won ? LEVELS : Math.min(step, LEVELS);
  const stepClass = cx(styles.step, moved && !reducedMotion && (direction === 'forward' ? styles.fromRight : styles.fromLeft));
  const field = BOOKING_FIELDS[step];

  const renderLevel = (current: BookingField) => {
    const problem = form.problems[current];
    const left = BOOKING_MAX_LENGTH.message - form.values.message.length;
    const showHint = current === 'message' && left <= booking.charactersLeftFrom;
    const describedBy = showHint ? form.hintId : undefined;
    const optional = !BOOKING_REQUIRED[current];
    const questionId = `${uid}-question`;
    return (
      <div key={current} className={stepClass} role="group" aria-label={levelText(step)}>
        {step === 0 && <p className={styles.intro}>{copy.intro}</p>}
        <label id={questionId} htmlFor={form.fieldId(current)} className={styles.question}>
          <Personal text={copy.steps[current].question(name)} name={name} />
        </label>

        {current === 'message' && (
          <>
            <p className={styles.lead}>{copy.steps.message.lead}</p>
            <div className={styles.chips} role="group" aria-label={copy.chipsLabel}>
              {copy.chips.map((chip) => {
                const on = messageLines.includes(chip);
                return (
                  <button key={chip} type="button" className={styles.chip} aria-pressed={on} onClick={() => toggleChip(chip)}>
                    <span className={styles.chipMark} aria-hidden="true">
                      {on ? '✓' : '+'}
                    </span>
                    {chip}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div ref={fieldRef} className={styles.field}>
          {current === 'message' ? (
            <textarea
              {...form.textareaProps(describedBy)}
              className={cx(styles.input, styles.textarea)}
              rows={4}
              placeholder={booking.fields.message.placeholder}
              onKeyDown={onMessageKeyDown}
              data-autofocus=""
            />
          ) : (
            <input
              {...form.inputProps(current, describedBy)}
              className={styles.input}
              placeholder={booking.fields[current].placeholder}
              data-autofocus=""
            />
          )}
          {optional && <span className={styles.optional}>{booking.fields.optional}</span>}
        </div>
        {problem && (
          <p id={form.errorId(current)} className={styles.error}>
            {booking.error(current, problem)}
          </p>
        )}
        {showHint && (
          <p id={form.hintId} className={styles.hint}>
            {booking.charactersLeft(left)}
          </p>
        )}

        <div className={styles.actions}>
          {step > 0 && (
            <button type="button" className={styles.back} onClick={() => goTo(step - 1, 'back')}>
              <span aria-hidden="true">← </span>
              {copy.back}
            </button>
          )}
          <span className={styles.keyHint} aria-hidden="true">
            {current === 'message' ? copy.submitHint(isMac ? '⌘' : 'Ctrl') : copy.enterHint}
          </span>
          {optional && (
            <button type="button" className={styles.skip} onClick={() => advance(true)}>
              {copy.skip}
            </button>
          )}
          <Button type="submit" icon={<ArrowRightIcon />} className={styles.next}>
            {step === LEVELS - 1 ? copy.review : copy.next}
          </Button>
        </div>
      </div>
    );
  };

  const summaryTitleId = `${uid}-summary`;
  const renderSummary = () => (
    <div key="summary" className={stepClass} role="group" aria-labelledby={summaryTitleId}>
      <h3 id={summaryTitleId} className={styles.question}>
        <WithDot text={copy.summary.title} />
      </h3>
      <p className={styles.lead}>{copy.summary.lead}</p>
      <dl className={styles.entry}>
        {BOOKING_FIELDS.map((item, index) => {
          const value = form.values[item].trim();
          return (
            <div key={item} className={cx(styles.entryRow, form.problems[item] && styles.entryProblem)}>
              <dt className={styles.entryLabel}>{booking.fields[item].label}</dt>
              <dd className={cx(styles.entryValue, !value && styles.entrySkipped)}>{value || copy.summary.skipped}</dd>
              <dd className={styles.entryEdit}>
                <button
                  type="button"
                  className={styles.edit}
                  aria-label={copy.summary.edit(booking.fields[item].label)}
                  disabled={submitting}
                  onClick={() => goTo(index, 'back')}
                >
                  {copy.summary.editShort}
                </button>
              </dd>
            </div>
          );
        })}
      </dl>
      {form.status === 'error' && (
        <p className={styles.submitError} role="alert">
          {booking.submitError}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        icon={submitting ? undefined : <ArrowRightIcon />}
        className={styles.claim}
        aria-busy={submitting || undefined}
        aria-disabled={submitting || undefined}
        data-autofocus=""
      >
        {submitting ? (
          <span className={styles.busy}>
            <Spinner />
            {booking.sending}
          </span>
        ) : (
          copy.summary.submit
        )}
      </Button>
      <div className={styles.actions}>
        {/* Not while sending: the values on the way must stay the ones shown. */}
        <button type="button" className={styles.back} disabled={submitting} onClick={() => goTo(LEVELS - 1, 'back')}>
          <span aria-hidden="true">← </span>
          {copy.back}
        </button>
      </div>
    </div>
  );

  const winTitleId = `${uid}-win`;

  return (
    <>
      <div className={styles.grid} aria-hidden="true" />
      <div className={cx(styles.game, won && styles.isWon)}>
        <h2 id={titleId} className="visually-hidden">
          {copy.title}
        </h2>

        <div className={styles.hud}>
          <p className={styles.level}>{won ? copy.won : levelText(step)}</p>
          <p className={styles.score}>
            <span className={styles.star}>
              <StarIcon />
            </span>
            <span className={styles.points}>{copy.points(shownScore)}</span>
            {pops.map((item) => (
              <span key={item.id} className={styles.pop} aria-hidden="true">
                {item.text}
              </span>
            ))}
          </p>
        </div>
        <div
          className={styles.progress}
          role="progressbar"
          aria-label={copy.progressLabel(done, LEVELS)}
          aria-valuemin={0}
          aria-valuemax={LEVELS}
          aria-valuenow={done}
        >
          {SEGMENT_TONES.map((tone, index) => (
            <span
              key={tone}
              className={cx(styles.segment, index < done && styles.segmentDone, index === step && !won && styles.segmentNow)}
              style={{ '--tone': `var(--tone-${tone})`, '--i': index } as CSSProperties}
            />
          ))}
        </div>

        {toast && (
          <p key={toast.id} className={styles.toast} aria-hidden="true">
            <span className={styles.toastIcon}>
              <StarIcon />
            </span>
            <span className={styles.toastKicker}>{copy.achievement}</span>
            <span className={styles.toastText}>{toast.text}</span>
          </p>
        )}

        <div ref={stageRef} className={styles.stage}>
          {won ? (
            <div className={styles.win} role="group" aria-labelledby={winTitleId}>
              <div className={styles.winGlow} aria-hidden="true" />
              <h3 id={winTitleId} ref={winTitleRef} tabIndex={-1} className={styles.winTitle} data-autofocus="">
                <WithDot text={copy.success.title} bounce />
              </h3>
              <p className={styles.finalScore}>
                <span className={styles.finalLabel}>{copy.success.score}</span>
                <span className={styles.finalValue}>{copy.points(shownScore)}</span>
                <span className={styles.finalBonus}>
                  {copy.bonus} +{copy.bonusPoints.toLocaleString('en-US')}
                </span>
              </p>
              <p className={styles.pitch}>{copy.success.pitch}</p>
              <p className={styles.nextUp}>{copy.success.next}</p>
              <Button type="button" variant="secondary" size="lg" className={styles.winClose} onClick={onClose}>
                {copy.success.close}
              </Button>
            </div>
          ) : (
            <form className={styles.form} noValidate autoComplete="off" data-1p-ignore="true" data-lpignore="true" data-bwignore="true" data-form-type="other" onSubmit={onSubmit} aria-labelledby={titleId}>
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
              {field ? renderLevel(field) : renderSummary()}
            </form>
          )}
        </div>
      </div>
    </>
  );
}
