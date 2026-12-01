import { getPersonFieldMessage, isPersonFieldCode } from "@/lib/validation/person-field-messages";
import type { DoctorError } from "./types";

/**
 * English wording for doctor error codes: the ONLY place this text lives.
 * Name, phone and email wording is shared with patients and staff.
 */
export function getDoctorErrorMessage(error: DoctorError): string {
  const { code, params } = error;
  if (isPersonFieldCode(code)) return getPersonFieldMessage({ code, params }, "doctor");

  switch (code) {
    case "email.duplicate":
      return "Another doctor already uses this email address.";
    case "specialty.required":
      return "Choose a specialisation.";
    case "specialty.tooLong":
      return `Specialisation must be ${params?.max ?? 60} characters or fewer.`;
    case "licenseNumber.required":
      return "Enter the medical licence number.";
    case "licenseNumber.invalid":
      return "Use 3 to 30 letters, digits, spaces, dashes or slashes, e.g. MED-20431.";
    case "licenseNumber.duplicate":
      return "Another doctor already has this licence number.";
    case "qualifications.tooLong":
      return `Qualifications must be ${params?.max ?? 150} characters or fewer.`;
    case "yearsOfExperience.invalid":
      return `Enter a whole number of years from ${params?.min ?? 0} to ${params?.max ?? 70}, or leave it empty.`;
    case "workingDays.required":
      return "Select at least one working day.";
    case "workStart.required":
      return "Choose when the working day starts.";
    case "workStart.invalid":
    case "workEnd.invalid":
      return "Enter a valid time.";
    case "workEnd.required":
      return "Choose when the working day ends.";
    case "workEnd.notAfterStart":
      return "The end time must be later than the start time.";
    case "doctor.notFound":
      return "This doctor no longer exists.";
    case "doctor.hasAppointments":
      return "This doctor has appointments, so the profile can't be deleted. Deactivate it instead to keep the appointment history.";
    default: {
      const unhandled: never = code;
      return unhandled;
    }
  }
}
