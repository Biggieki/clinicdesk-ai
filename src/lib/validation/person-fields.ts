/**
 * Validation rules for the contact fields every PERSON record has (patients,
 * doctors, staff): full name, phone number and email. One implementation, so
 * a phone number that is valid on the Patients page is valid everywhere.
 *
 * Like the rest of the app, problems are returned as codes (+ numbers), never
 * as English sentences. Wording lives in person-field-messages.ts.
 */

export type PersonFieldErrorCode =
  | "fullName.required"
  | "fullName.tooShort"
  | "fullName.tooLong"
  | "fullName.invalidChars"
  | "phone.required"
  | "phone.invalidChars"
  | "phone.length"
  | "email.required"
  | "email.invalid";

export interface PersonFieldError<Code extends string = PersonFieldErrorCode> {
  code: Code;
  params?: { min?: number; max?: number };
}

// \p{L} = any letter in any script, \p{M} = combining marks, so Somali, Turkish
// and Arabic names validate as well as English ones. Full stops allow titles ("Dr.").
const NAME_PATTERN = /^[\p{L}][\p{L}\p{M}'’.\- ]*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s().-]+$/;

export const NAME_LIMITS = { min: 2, max: 100 } as const;
export const PHONE_LIMITS = { min: 7, max: 15 } as const;
export const MAX_EMAIL_LENGTH = 254;

/** Trims and collapses repeated spaces: "  Layla   Ismail " -> "Layla Ismail". */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** Lower-cased and trimmed, so "Layla@Example.com " and "layla@example.com" are the same address. */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Expects an already normalised name (see normalizeName). */
export function validateFullName(
  value: string,
): PersonFieldError<"fullName.required" | "fullName.tooShort" | "fullName.tooLong" | "fullName.invalidChars"> | undefined {
  if (!value) return { code: "fullName.required" };
  if (value.length < NAME_LIMITS.min) return { code: "fullName.tooShort", params: { min: NAME_LIMITS.min } };
  if (value.length > NAME_LIMITS.max) return { code: "fullName.tooLong", params: { max: NAME_LIMITS.max } };
  if (!NAME_PATTERN.test(value)) return { code: "fullName.invalidChars" };
  return undefined;
}

/** Expects a trimmed value. Counts digits only, so spaces and dashes don't matter. */
export function validatePhone(
  value: string,
): PersonFieldError<"phone.required" | "phone.invalidChars" | "phone.length"> | undefined {
  if (!value) return { code: "phone.required" };
  if (!PHONE_PATTERN.test(value)) return { code: "phone.invalidChars" };
  const digits = value.replace(/\D/g, "").length;
  if (digits < PHONE_LIMITS.min || digits > PHONE_LIMITS.max) {
    return { code: "phone.length", params: { ...PHONE_LIMITS } };
  }
  return undefined;
}

/** Format check only. Whether an empty email is allowed is the caller's decision. */
export function isValidEmail(value: string): boolean {
  return value.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(value);
}

/** Expects a normalised email (see normalizeEmail). */
export function validateEmail(
  value: string,
  { required }: { required: boolean },
): PersonFieldError<"email.required" | "email.invalid"> | undefined {
  if (!value) return required ? { code: "email.required" } : undefined;
  return isValidEmail(value) ? undefined : { code: "email.invalid" };
}
