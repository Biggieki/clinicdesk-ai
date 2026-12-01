import { utcToZonedParts, zonedTimeToUtc } from "@/lib/datetime";
import { findConflict, conflictError } from "./scheduling";
import {
  BLOCKING_STATUSES,
  DURATION_OPTIONS,
  MAX_REASON_LENGTH,
  type Appointment,
  type AppointmentDetails,
  type AppointmentError,
  type AppointmentFormErrors,
  type AppointmentFormValues,
  type AppointmentStatus,
} from "./types";

export type AppointmentParseResult =
  | { success: true; data: AppointmentDetails }
  | { success: false; errors: AppointmentFormErrors };

export interface AppointmentFormContext {
  /** IANA time zone of the clinic. The date and time typed in are wall-clock time there. */
  timeZone: string;
  /** The current moment. Passed in so this function stays pure and testable. */
  now: Date;
  /** IDs of patients / doctors that exist in this clinic. */
  patientIds: ReadonlySet<string>;
  doctorIds: ReadonlySet<string>;
  /** This clinic's appointments, for the double-booking check. */
  appointments: readonly Appointment[];
  /** The status the appointment will have. Only time-occupying statuses can conflict. */
  status: AppointmentStatus;
  /** Set when editing: the appointment is excluded from its own conflict check. */
  editingId?: string;
  /** Set when editing: an unchanged start time is not rejected for being in the past. */
  originalStartsAt?: string;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/; // real 24-hour times only

/**
 * Validates the booking form and converts it to storable data.
 *
 * The date and time are wall-clock values at the clinic. They are converted to
 * a UTC instant using the clinic's time zone, so "10:30" means 10:30 where the
 * clinic is, no matter where the browser is.
 *
 * IMPORTANT: this is user-experience validation. The data hook re-checks
 * existence and double-booking, and a real database must enforce them again.
 */
export function parseAppointmentForm(
  values: AppointmentFormValues,
  ctx: AppointmentFormContext,
): AppointmentParseResult {
  const errors: AppointmentFormErrors = {};
  const set = (field: keyof AppointmentFormValues, error: AppointmentError) => {
    errors[field] = error;
  };

  if (!values.patientId) set("patientId", { code: "patientId.required" });
  else if (!ctx.patientIds.has(values.patientId)) set("patientId", { code: "patientId.notFound" });

  if (!values.doctorId) set("doctorId", { code: "doctorId.required" });
  else if (!ctx.doctorIds.has(values.doctorId)) set("doctorId", { code: "doctorId.notFound" });

  const duration = Number(values.durationMinutes);
  if (!(DURATION_OPTIONS as readonly number[]).includes(duration)) {
    set("durationMinutes", { code: "durationMinutes.invalid" });
  }

  const reason = values.reason.trim();
  if (reason.length > MAX_REASON_LENGTH) {
    set("reason", { code: "reason.tooLong", params: { max: MAX_REASON_LENGTH } });
  }

  // Date and time -> one UTC instant.
  let startsAt: string | null = null;
  if (!values.date) set("date", { code: "date.required" });
  else if (!DATE_PATTERN.test(values.date)) set("date", { code: "date.invalid" });

  if (!values.time) set("time", { code: "time.required" });
  else if (!TIME_PATTERN.test(values.time)) set("time", { code: "time.invalid" });

  if (!errors.date && !errors.time) {
    startsAt = zonedTimeToUtc(values.date, values.time, ctx.timeZone);
    if (startsAt === null) {
      // The format was fine, so either the date is impossible (30 February)
      // or the time was skipped by a clock change.
      const dateExists = utcToZonedParts(`${values.date}T12:00:00Z`, "UTC")?.date === values.date;
      set(dateExists ? "time" : "date", { code: dateExists ? "time.nonexistent" : "date.invalid" });
    }
  }

  if (startsAt !== null) {
    const isUnchanged = ctx.originalStartsAt !== undefined && Date.parse(ctx.originalStartsAt) === Date.parse(startsAt);
    if (Date.parse(startsAt) < ctx.now.getTime() && !isUnchanged) {
      set("date", { code: "date.past" });
    }
  }

  // Double-booking: only when the rest is valid, and only for statuses that occupy time.
  if (
    startsAt !== null &&
    !errors.doctorId &&
    !errors.durationMinutes &&
    !errors.date &&
    BLOCKING_STATUSES.includes(ctx.status)
  ) {
    const conflict = findConflict(
      ctx.appointments,
      { doctorId: values.doctorId, startsAt, durationMinutes: duration },
      ctx.editingId,
    );
    if (conflict) set("time", conflictError(conflict));
  }

  if (Object.keys(errors).length > 0 || startsAt === null) {
    return { success: false, errors };
  }

  return {
    success: true,
    data: {
      patientId: values.patientId,
      doctorId: values.doctorId,
      startsAt,
      durationMinutes: duration,
      reason,
    },
  };
}
