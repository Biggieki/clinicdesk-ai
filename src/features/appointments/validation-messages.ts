import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import { formatClockTime, formatTime, formatTimestamp } from "@/lib/datetime";
import { WEEKDAY_LABELS } from "@/features/doctors/types";
import { formatWorkingDays } from "@/features/doctors/utils";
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
    case "patientId.inactive":
      return "This patient is marked Inactive and can't be booked for new appointments. Set them to Active on the Patients page first.";
    case "patientId.archived":
      return "This patient's record is archived and can't be booked for new appointments. Restore it on the Patients page first.";
    case "doctorId.required":
      return "Select a doctor.";
    case "doctorId.notFound":
      return "This doctor is not available. Choose another doctor.";
    case "doctorId.inactive":
      return "This doctor is inactive and can't take new appointments. Choose another doctor.";
    case "doctorId.onLeave":
      return "This doctor is on leave and can't take new appointments right now. Choose another doctor.";
    case "date.required":
      return "Choose a date.";
    case "date.invalid":
      return "Enter a valid date.";
    case "date.past":
      return "Choose a date and time in the future.";
    case "date.notWorkingDay": {
      const day = params?.day ? `on ${WEEKDAY_LABELS[params.day]}s` : "on this day";
      const days = params?.workingDays ? ` Working days: ${formatWorkingDays(params.workingDays)}.` : "";
      return `This doctor doesn't work ${day}.${days} Choose another date or doctor.`;
    }
    case "time.required":
      return "Choose a time.";
    case "time.invalid":
      return "Enter a valid time.";
    case "time.nonexistent":
      return "That time does not exist on this date because of a clock change. Choose another time.";
    case "time.outsideWorkingHours": {
      if (!params?.workStart || !params.workEnd) return "This is outside the doctor's working hours. Choose another time.";
      const from = formatClockTime(params.workStart, settings);
      const to = formatClockTime(params.workEnd, settings);
      return `This is outside the doctor's working hours (${from} to ${to}). The whole appointment must fit inside them.`;
    }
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
