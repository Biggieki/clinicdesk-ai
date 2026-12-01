import { formatClockTime } from "@/lib/datetime";
import { matchesSearch } from "@/lib/search";
import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import { getInitials } from "@/features/patients/utils";
import {
  AVAILABILITY_LABELS,
  WEEKDAYS,
  WEEKDAY_SHORT_LABELS,
  type Doctor,
  type DoctorAvailability,
  type DoctorFormValues,
  type DoctorStatus,
  type Weekday,
} from "./types";

/** "Dr. Layla Ismail" -> "LI": the title is skipped so avatars show the person's initials. */
export function getDoctorInitials(fullName: string): string {
  return getInitials(fullName.replace(/^\s*(dr|prof)\.?\s+/i, ""));
}

/**
 * Compact list of working days, joining runs of 3+ consecutive days:
 * ["sat","sun","mon","tue","wed"] -> "Sat–Wed", ["sat","mon","wed"] -> "Sat, Mon, Wed".
 */
export function formatWorkingDays(days: readonly Weekday[]): string {
  const indexes = WEEKDAYS.map((day, i) => (days.includes(day) ? i : -1)).filter((i) => i >= 0);
  if (indexes.length === 0) return "No working days";
  if (indexes.length === WEEKDAYS.length) return "Every day";
  const parts: string[] = [];
  let runStart = indexes[0];
  for (let k = 1; k <= indexes.length; k++) {
    if (k < indexes.length && indexes[k] === indexes[k - 1] + 1) continue;
    const runEnd = indexes[k - 1];
    const first = WEEKDAY_SHORT_LABELS[WEEKDAYS[runStart]];
    const last = WEEKDAY_SHORT_LABELS[WEEKDAYS[runEnd]];
    if (runEnd - runStart >= 2) parts.push(`${first}–${last}`);
    else if (runEnd === runStart) parts.push(first);
    else parts.push(first, last);
    if (k < indexes.length) runStart = indexes[k];
  }
  return parts.join(", ");
}

/** "8:00 AM – 4:00 PM" in the clinic's locale. */
export function formatWorkingHours(doctor: Pick<Doctor, "workingHours">, settings: Pick<ClinicSettings, "locale">): string {
  return `${formatClockTime(doctor.workingHours.start, settings)} – ${formatClockTime(doctor.workingHours.end, settings)}`;
}

/** "Sat–Thu · 8:00 AM – 4:00 PM" */
export function formatSchedule(doctor: Pick<Doctor, "workingDays" | "workingHours">, settings: Pick<ClinicSettings, "locale">): string {
  return `${formatWorkingDays(doctor.workingDays)} · ${formatWorkingHours(doctor, settings)}`;
}

/** What the booking form and lists show next to a name: "Inactive", "On leave" or nothing. */
export function doctorStateLabel(doctor: Pick<Doctor, "status" | "availability">): string | null {
  if (doctor.status === "inactive") return "Inactive";
  if (doctor.availability !== "available") return AVAILABILITY_LABELS[doctor.availability];
  return null;
}

// ---------------------------------------------------------------------------
// Search and filters
// ---------------------------------------------------------------------------

export interface DoctorFilters {
  query: string;
  specialty: string | "all";
  status: DoctorStatus | "all";
  availability: DoctorAvailability | "all";
  /** Only doctors who work on this day. */
  workingDay: Weekday | "all";
}

export const NO_DOCTOR_FILTERS: DoctorFilters = {
  query: "", specialty: "all", status: "all", availability: "all", workingDay: "all",
};

export function hasActiveDoctorFilters(filters: DoctorFilters): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.specialty !== "all" ||
    filters.status !== "all" ||
    filters.availability !== "all" ||
    filters.workingDay !== "all"
  );
}

/** Search words match name, specialisation, email, licence number, qualifications or phone digits. */
export function matchesDoctorQuery(doctor: Doctor, query: string): boolean {
  return matchesSearch(
    query,
    [doctor.fullName, doctor.specialty, doctor.email, doctor.licenseNumber, doctor.qualifications],
    [doctor.phone],
  );
}

export function filterDoctors(doctors: readonly Doctor[], filters: DoctorFilters): Doctor[] {
  return doctors.filter((doctor) => {
    if (filters.specialty !== "all" && doctor.specialty !== filters.specialty) return false;
    if (filters.status !== "all" && doctor.status !== filters.status) return false;
    if (filters.availability !== "all" && doctor.availability !== filters.availability) return false;
    if (filters.workingDay !== "all" && !doctor.workingDays.includes(filters.workingDay)) return false;
    return matchesDoctorQuery(doctor, filters.query);
  });
}

/** Drops system-assigned fields to get editable form state. */
export function doctorToFormValues(doctor: Doctor): DoctorFormValues {
  return {
    fullName: doctor.fullName,
    specialty: doctor.specialty,
    email: doctor.email,
    phone: doctor.phone,
    licenseNumber: doctor.licenseNumber,
    qualifications: doctor.qualifications,
    yearsOfExperience: doctor.yearsOfExperience === null ? "" : String(doctor.yearsOfExperience),
    workingDays: [...doctor.workingDays],
    workStart: doctor.workingHours.start,
    workEnd: doctor.workingHours.end,
    availability: doctor.availability,
    status: doctor.status,
  };
}
