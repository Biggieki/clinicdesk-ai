import { addMinutes, utcToZonedParts } from "@/lib/datetime";
import { WEEKDAY_BY_JS_DAY, type Doctor, type Weekday } from "@/features/doctors/types";
import type { Patient } from "@/features/patients/types";
import {
  BLOCKING_STATUSES,
  UPCOMING_STATUSES,
  type Appointment,
  type AppointmentDetails,
  type AppointmentError,
  type AppointmentStatus,
} from "./types";

/**
 * Double-booking rules. Pure functions with no React or storage, so the same
 * logic can run in the browser today and be backed by a database constraint later.
 *
 * DATABASE PHASE: this check alone is not safe against two people booking at the
 * same moment. Postgres should enforce it too, with an EXCLUSION constraint on
 * (doctor_id, tstzrange(starts_at, ends_at)) for active appointments.
 */

interface TimeSlot {
  startsAt: string;
  durationMinutes: number;
}

export function endsAt(slot: TimeSlot): string {
  return addMinutes(slot.startsAt, slot.durationMinutes);
}

/** Two slots overlap when each starts before the other ends. Back-to-back slots do not overlap. */
export function overlaps(a: TimeSlot, b: TimeSlot): boolean {
  return Date.parse(a.startsAt) < Date.parse(endsAt(b)) && Date.parse(b.startsAt) < Date.parse(endsAt(a));
}

/**
 * Finds an active appointment of the same doctor that overlaps the candidate.
 * `appointments` must already be limited to one clinic.
 * `ignoreId` excludes the appointment being edited, so it can't conflict with itself.
 */
export function findConflict(
  appointments: readonly Appointment[],
  candidate: TimeSlot & { doctorId: string },
  ignoreId?: string,
): Appointment | undefined {
  return appointments.find(
    (existing) =>
      existing.id !== ignoreId &&
      existing.doctorId === candidate.doctorId &&
      BLOCKING_STATUSES.includes(existing.status) &&
      overlaps(existing, candidate),
  );
}

export function conflictError(conflict: Appointment): AppointmentError {
  return {
    code: "slot.conflict",
    params: { conflictStartsAt: conflict.startsAt, conflictEndsAt: endsAt(conflict) },
  };
}

// ---------------------------------------------------------------------------
// Doctor availability (Milestone 4)
// ---------------------------------------------------------------------------

/** Day of the week of a calendar date ("2030-03-12" -> "tue"). */
export function weekdayOf(calendarDate: string): Weekday | null {
  const date = new Date(`${calendarDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return WEEKDAY_BY_JS_DAY[date.getUTCDay()];
}

/** True when the doctor can be offered for NEW bookings at all (any day, any time). */
export function isBookable(doctor: Pick<Doctor, "status" | "availability">): boolean {
  return doctor.status === "active" && doctor.availability === "available";
}

/**
 * Can this doctor take this booking? Returns the first problem, or null.
 *
 *   1. the doctor must be active (inactive = left the clinic);
 *   2. the doctor must not be on leave;
 *   3. the appointment must start on one of the doctor's working days;
 *   4. the WHOLE appointment must fit inside the working hours
 *      (a 30-minute visit at 15:45 does not fit a day that ends at 16:00).
 *
 * Working days and hours are wall-clock values at the clinic, so the slot is
 * converted to the clinic's time zone first.
 */
export function checkDoctorAvailability(
  doctor: Doctor,
  slot: TimeSlot,
  timeZone: string,
): AppointmentError | null {
  if (doctor.status !== "active") return { code: "doctorId.inactive" };
  if (doctor.availability !== "available") return { code: "doctorId.onLeave" };

  const start = utcToZonedParts(slot.startsAt, timeZone);
  const end = utcToZonedParts(endsAt(slot), timeZone);
  if (!start || !end) return null; // malformed timestamps are reported by other rules

  const day = weekdayOf(start.date);
  if (day && !doctor.workingDays.includes(day)) {
    return { code: "date.notWorkingDay", params: { day, workingDays: doctor.workingDays } };
  }

  const { start: workStart, end: workEnd } = doctor.workingHours;
  // "HH:mm" strings compare correctly as text. An appointment that runs past
  // midnight ends on another date and can never fit.
  const fits = start.time >= workStart && end.date === start.date && end.time <= workEnd;
  if (!fits) return { code: "time.outsideWorkingHours", params: { workStart, workEnd } };
  return null;
}

/**
 * Whether a write must pass checkDoctorAvailability.
 *
 * New upcoming bookings always do. An existing appointment only does when it
 * is (still) upcoming AND something that decides the doctor's time changed:
 * the doctor, the start, the length, or it is being brought back from
 * cancelled / no-show. Editing only the reason, or marking a visit completed,
 * never fails because the doctor has since been deactivated or gone on leave.
 */
export function needsAvailabilityCheck(
  next: Pick<AppointmentDetails, "doctorId" | "startsAt" | "durationMinutes"> & { status: AppointmentStatus },
  previous?: Pick<AppointmentDetails, "doctorId" | "startsAt" | "durationMinutes"> & { status: AppointmentStatus },
): boolean {
  if (!UPCOMING_STATUSES.includes(next.status)) return false;
  if (!previous) return true;
  return (
    !UPCOMING_STATUSES.includes(previous.status) ||
    previous.doctorId !== next.doctorId ||
    Date.parse(previous.startsAt) !== Date.parse(next.startsAt) ||
    previous.durationMinutes !== next.durationMinutes
  );
}

/**
 * Can this patient take a NEW appointment? Inactive and archived patients
 * can't. Their existing appointments are never touched by this rule.
 */
export function checkPatientBookable(patient: Pick<Patient, "status" | "archivedAt">): AppointmentError | null {
  if (patient.archivedAt !== undefined) return { code: "patientId.archived" };
  if (patient.status !== "active") return { code: "patientId.inactive" };
  return null;
}

/**
 * Whether the patient must be bookable for this write: when the appointment
 * is new, is given to a different patient, or is un-cancelled back into an
 * upcoming status. Rescheduling a patient's existing booking, or recording
 * what happened (completed, no-show, cancelled), is always allowed, so
 * archiving or deactivating a patient never blocks their history.
 */
export function needsPatientCheck(
  next: Pick<AppointmentDetails, "patientId"> & { status: AppointmentStatus },
  previous?: Pick<AppointmentDetails, "patientId"> & { status: AppointmentStatus },
): boolean {
  if (!UPCOMING_STATUSES.includes(next.status)) return false;
  if (!previous) return true;
  return !UPCOMING_STATUSES.includes(previous.status) || previous.patientId !== next.patientId;
}
