import { useCallback, useId, useMemo, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react';
import {
  BOOKING_FIELDS,
  BOOKING_HONEYPOT,
  BOOKING_MAX_LENGTH,
  BOOKING_REQUIRED,
  checkBookingField,
  checkBookingValues,
  emptyBookingValues,
  submitBooking,
  type BookingField,
  type BookingProblem,
  type BookingProblems,
  type BookingValues,
} from '../../lib/booking';

export type BookingStatus = 'idle' | 'submitting' | 'success' | 'error';

export type SubmitOutcome =
  | { kind: 'invalid'; field: BookingField }
  | { kind: 'sent' }
  | { kind: 'failed' }
  | { kind: 'busy' };

/** Each input's own attributes (the textarea, `message`, takes none of these). */
const INPUT_ATTRIBUTES = {
  name: { type: 'text', autoCapitalize: 'words' },
  email: { type: 'email', inputMode: 'email', autoCapitalize: 'off', spellCheck: false },
  phone: { type: 'tel', inputMode: 'tel' },
} as const satisfies Record<Exclude<BookingField, 'message'>, InputHTMLAttributes<HTMLInputElement>>;

export type InputField = keyof typeof INPUT_ATTRIBUTES;

/**
 * No autofill, autocomplete or password manager on the fields (owner, 2026-12-23):
 * `autocomplete="off"` for the browser's own suggestions, the opt-out attributes the common
 * password managers read (1Password, LastPass, Bitwarden, Dashlane, Proton Pass), and element
 * names that browsers do not recognise (`bk_name`…; what is posted is built from the values in
 * `submitBooking`, with the real field names). Some browsers may still offer their address
 * autofill on fields they recognise by their label; no attribute rules that out entirely.
 */
const NO_AUTOFILL = {
  autoComplete: 'off',
  'data-1p-ignore': 'true',
  'data-lpignore': 'true',
  'data-bwignore': 'true',
  'data-form-type': 'other',
  'data-protonpass-ignore': 'true',
} as const;

/** What a field's element needs, for `<input>` and `<textarea>` alike. */
interface CommonFieldProps {
  id: string;
  /** The element's name: not the field's own (see NO_AUTOFILL). */
  name: string;
  autoComplete: 'off';
  'data-1p-ignore': 'true';
  'data-lpignore': 'true';
  'data-bwignore': 'true';
  'data-form-type': 'other';
  'data-protonpass-ignore': 'true';
  value: string;
  maxLength: number;
  required: boolean;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
  onBlur: () => void;
}

export interface BookingForm {
  values: BookingValues;
  problems: BookingProblems;
  status: BookingStatus;
  /** The element ids of a field, its error message, and the message's characters-left hint. */
  fieldId: (field: BookingField) => string;
  errorId: (field: BookingField) => string;
  hintId: string;
  setValue: (field: BookingField | typeof BOOKING_HONEYPOT, value: string) => void;
  /** Checks one field and shows (or clears) its message; true when it is fine. */
  validate: (field: BookingField) => boolean;
  inputProps: (
    field: InputField,
    describedBy?: string,
  ) => CommonFieldProps & (typeof INPUT_ATTRIBUTES)[InputField] & { onChange: (event: ChangeEvent<HTMLInputElement>) => void };
  textareaProps: (describedBy?: string) => CommonFieldProps & { onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void };
  honeypotProps: () => {
    name: typeof BOOKING_HONEYPOT;
    value: string;
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  };
  /** Checks every field, then sends. On problems, the first field with one is returned. */
  submit: () => Promise<SubmitOutcome>;
  reset: () => void;
}

/**
 * The booking form's state, shared by both versions of the popup (the popup holds one, so the
 * values survive a switch of version): values, per-field problems, and the submission's status.
 * A field is checked when it loses focus with something in it (an empty required field is only
 * flagged on advance or submit), and again on every change once it shows a problem, so the
 * message goes as soon as it is fixed. The values stay in memory only.
 */
export function useBookingForm(): BookingForm {
  const baseId = useId();
  const [values, setValues] = useState<BookingValues>(emptyBookingValues);
  const [problems, setProblems] = useState<BookingProblems>({});
  const [status, setStatus] = useState<BookingStatus>('idle');
  // The latest state, for handlers that run between renders.
  const valuesRef = useRef(values);
  const problemsRef = useRef(problems);
  const statusRef = useRef(status);

  const writeProblems = useCallback((next: BookingProblems) => {
    problemsRef.current = next;
    setProblems(next);
  }, []);

  const writeStatus = useCallback((next: BookingStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const showProblem = useCallback(
    (field: BookingField, problem: BookingProblem | null) => {
      const current = problemsRef.current;
      if ((current[field] ?? null) === problem) return;
      const next = { ...current };
      if (problem) next[field] = problem;
      else delete next[field];
      writeProblems(next);
    },
    [writeProblems],
  );

  const validate = useCallback(
    (field: BookingField) => {
      const problem = checkBookingField(field, valuesRef.current[field]);
      showProblem(field, problem);
      return problem === null;
    },
    [showProblem],
  );

  const setValue = useCallback(
    (field: BookingField | typeof BOOKING_HONEYPOT, value: string) => {
      const next = { ...valuesRef.current, [field]: value };
      valuesRef.current = next;
      setValues(next);
      if (field !== BOOKING_HONEYPOT && problemsRef.current[field]) showProblem(field, checkBookingField(field, value));
    },
    [showProblem],
  );

  const blur = useCallback(
    (field: BookingField) => {
      if (valuesRef.current[field].trim() !== '' || problemsRef.current[field]) validate(field);
    },
    [validate],
  );

  const submit = useCallback(async (): Promise<SubmitOutcome> => {
    if (statusRef.current === 'submitting') return { kind: 'busy' };
    const found = checkBookingValues(valuesRef.current);
    writeProblems(found);
    const first = BOOKING_FIELDS.find((field) => found[field]);
    if (first) return { kind: 'invalid', field: first };
    writeStatus('submitting');
    try {
      await submitBooking(valuesRef.current);
      writeStatus('success');
      return { kind: 'sent' };
    } catch {
      writeStatus('error');
      return { kind: 'failed' };
    }
  }, [writeProblems, writeStatus]);

  const reset = useCallback(() => {
    const empty = emptyBookingValues();
    valuesRef.current = empty;
    setValues(empty);
    writeProblems({});
    writeStatus('idle');
  }, [writeProblems, writeStatus]);

  return useMemo<BookingForm>(() => {
    const fieldId = (field: BookingField) => `${baseId}-${field}`;
    const errorId = (field: BookingField) => `${baseId}-${field}-error`;
    const common = (field: BookingField, describedBy?: string): CommonFieldProps => {
      const describe = [problems[field] ? errorId(field) : '', describedBy ?? ''].filter(Boolean).join(' ');
      return {
        id: fieldId(field),
        ...NO_AUTOFILL,
        name: `bk_${field}`,
        value: values[field],
        maxLength: BOOKING_MAX_LENGTH[field],
        required: BOOKING_REQUIRED[field],
        'aria-invalid': problems[field] ? true : undefined,
        'aria-describedby': describe || undefined,
        onBlur: () => blur(field),
      };
    };
    return {
      values,
      problems,
      status,
      fieldId,
      errorId,
      hintId: `${baseId}-message-hint`,
      setValue,
      validate,
      inputProps: (field, describedBy) => ({
        ...common(field, describedBy),
        ...INPUT_ATTRIBUTES[field],
        onChange: (event) => setValue(field, event.currentTarget.value),
      }),
      textareaProps: (describedBy) => ({
        ...common('message', describedBy),
        onChange: (event) => setValue('message', event.currentTarget.value),
      }),
      honeypotProps: () => ({
        name: BOOKING_HONEYPOT,
        value: values[BOOKING_HONEYPOT],
        onChange: (event) => setValue(BOOKING_HONEYPOT, event.currentTarget.value),
      }),
      submit,
      reset,
    };
  }, [baseId, values, problems, status, setValue, validate, blur, submit, reset]);
}
