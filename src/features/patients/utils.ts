import { matchesSearch } from "@/lib/search";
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

/** The number part of a Patient ID: "CD-1011" -> 1011 (NaN if there is none). */
export function patientNumberValue(patientNumber: string): number {
  const match = /(\d+)$/.exec(patientNumber);
  return match ? Number(match[1]) : NaN;
}

/** Numbering starts after this, so the first Patient ID is "CD-1001". */
export const FIRST_PATIENT_NUMBER_BASE = 1000;

/**
 * Next Patient ID for ONE clinic, e.g. "CD-1011".
 * Pass only that clinic's patients (archived ones included): each clinic has
 * its own sequence. `lastIssued` is the highest number this clinic has EVER
 * handed out, so a number is never reused even if its record disappears.
 */
export function nextPatientNumber(clinicPatients: readonly Patient[], lastIssued = FIRST_PATIENT_NUMBER_BASE): string {
  return `${PATIENT_NUMBER_PREFIX}-${highestPatientNumber(clinicPatients, lastIssued) + 1}`;
}

/** Highest number among these patients and `lastIssued`. */
export function highestPatientNumber(clinicPatients: readonly Patient[], lastIssued = FIRST_PATIENT_NUMBER_BASE): number {
  return clinicPatients.reduce((max, patient) => {
    const n = patientNumberValue(patient.patientNumber);
    return Number.isFinite(n) && n > max ? n : max;
  }, lastIssued);
}

/** Archived records are kept for history but are no longer in use. */
export function isArchived(patient: Patient): boolean {
  return patient.archivedAt !== undefined;
}

/** Only active, non-archived patients can be booked for new appointments. */
export function isPatientBookable(patient: Patient): boolean {
  return patient.status === "active" && !isArchived(patient);
}

// ---------------------------------------------------------------------------
// Search and form helpers
// ---------------------------------------------------------------------------

/**
 * Search by name, phone number or Patient ID.
 *
 * Every word typed must match something. Words match the name / Patient ID
 * text ("ahm", "mohamed ahmed", "cd-1006") or the phone's digits, ignoring
 * spaces, dashes and brackets, so "5550108" finds "+000 555 0108".
 * The internal opaque `id` is deliberately not searchable.
 * The matching rule is shared with doctors and staff (src/lib/search.ts).
 */
export function matchesQuery(patient: Patient, query: string): boolean {
  return matchesSearch(query, [patient.fullName, patient.patientNumber], [patient.phone]);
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
