import { addMinutes } from "@/lib/datetime";
import { BLOCKING_STATUSES, type Appointment, type AppointmentError } from "./types";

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
