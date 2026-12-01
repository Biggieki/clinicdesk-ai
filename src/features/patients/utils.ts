import type { Patient, PatientFormValues } from "./types";

/** Prefix of the human-friendly Patient ID. Will become a per-clinic setting. */
export const PATIENT_NUMBER_PREFIX = "CD";

/** First letter of the first and last word: "Hodan Warsame" -> "HW". */
export function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return `${first}${last}`.toUpperCase();
}

// ---------------------------------------------------------------------------
// Dates and time zones: shared implementations live in src/lib/datetime.ts and
// are re-exported here so existing imports keep working.
// ---------------------------------------------------------------------------

export { formatDate, formatTimestamp, todayInTimeZone } from "@/lib/datetime";

/** Age in whole years on `today`. Both arguments are YYYY-MM-DD calendar dates. */
export function calculateAge(dateOfBirth: string, today: string): number | null {
  const dob = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
  const now = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!dob || !now) return null;
  let age = Number(now[1]) - Number(dob[1]);
  if (`${now[2]}${now[3]}` < `${dob[2]}${dob[3]}`) age -= 1; // birthday not reached yet this year
  return age >= 0 ? age : null;
}

// ---------------------------------------------------------------------------
// Identifiers
// ---------------------------------------------------------------------------

// createId lives in src/lib/ids.ts (shared by every module); re-exported for existing imports.
export { createId } from "@/lib/ids";

/**
 * Next Patient ID for ONE clinic, e.g. "CD-1011".
 * Pass only that clinic's patients: each clinic has its own sequence.
 */
export function nextPatientNumber(clinicPatients: readonly Patient[]): string {
  const highest = clinicPatients.reduce((max, patient) => {
    const match = /(\d+)$/.exec(patient.patientNumber);
    const n = match ? Number(match[1]) : NaN;
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000);
  return `${PATIENT_NUMBER_PREFIX}-${highest + 1}`;
}

// ---------------------------------------------------------------------------
// Search and form helpers
// ---------------------------------------------------------------------------

const digitsOnly = (value: string) => value.replace(/\D/g, "");

/**
 * Search by name, phone number or Patient ID.
 *
 * Every word typed must match something. Words match the name / Patient ID
 * text ("ahm", "mohamed ahmed", "cd-1006") or the phone's digits, ignoring
 * spaces, dashes and brackets, so "5550108" finds "+000 555 0108".
 * The internal opaque `id` is deliberately not searchable.
 */
export function matchesQuery(patient: Patient, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  const text = `${patient.fullName} ${patient.patientNumber}`.toLowerCase();
  const phoneDigits = digitsOnly(patient.phone);

  return words.every((word) => {
    if (text.includes(word)) return true;
    const wordDigits = digitsOnly(word);
    return wordDigits.length > 0 && phoneDigits.includes(wordDigits);
  });
}

/** Drops system-assigned fields to get editable form state. */
export function patientToFormValues(patient: Patient): PatientFormValues {
  return {
    fullName: patient.fullName,
    phone: patient.phone,
    gender: patient.gender,
    dateOfBirth: patient.dateOfBirth,
    email: patient.email,
    status: patient.status,
  };
}
