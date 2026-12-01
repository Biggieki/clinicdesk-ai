import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import { formatTime, formatTimestamp } from "@/lib/datetime";
import type { AppointmentError } from "./types";

/**
 * English wording for appointment error codes: the ONLY place this text lives.
 * Times in messages are shown in the clinic's time zone, using its settings.
 * The `never` check makes TypeScript fail the build if a code has no message.
 */
export function getAppointmentErrorMessage(
  { code, params }: AppointmentError,
  settings: ClinicSettings,
): string {
  switch (code) {
    case "patientId.required":
      return "Select a patient.";
    case "patientId.notFound":
      return "This patient no longer exists. Choose another patient.";
    case "doctorId.required":
      return "Select a doctor.";
    case "doctorId.notFound":
      return "This doctor is not available. Choose another doctor.";
    case "date.required":
      return "Choose a date.";
    case "date.invalid":
      return "Enter a valid date.";
    case "date.past":
      return "Choose a date and time in the future.";
    case "time.required":
      return "Choose a time.";
    case "time.invalid":
      return "Enter a valid time.";
    case "time.nonexistent":
      return "That time does not exist on this date because of a clock change. Choose another time.";
    case "durationMinutes.invalid":
      return "Choose a duration.";
    case "reason.tooLong":
      return `Reason must be ${params?.max ?? 200} characters or fewer.`;
    case "slot.conflict": {
      const headline = "This doctor already has an appointment during this time.";
      if (!params?.conflictStartsAt || !params.conflictEndsAt) return headline;
      const day = formatTimestamp(params.conflictStartsAt, settings);
      const from = formatTime(params.conflictStartsAt, settings);
      const to = formatTime(params.conflictEndsAt, settings);
      return `${headline} The existing booking runs from ${from} to ${to} on ${day}. Choose another time or doctor.`;
    }
    case "appointment.notFound":
      return "This appointment no longer exists.";
    default: {
      const unhandled: never = code;
      return unhandled;
    }
  }
}
