import { getPersonFieldMessage } from "@/lib/validation/person-field-messages";
import type { PatientError, ValidationError } from "./types";

/**
 * English wording for validation codes: the ONLY place validation text lives.
 *
 * The `never` check in the default branch makes TypeScript fail the build if a
 * new ValidationErrorCode is added without a message. When languages are added,
 * this becomes one message table per language.
 */
export function getErrorMessage({ code, params }: ValidationError): string {
  switch (code) {
    case "fullName.required":
    case "fullName.tooShort":
    case "fullName.tooLong":
    case "fullName.invalidChars":
    case "phone.required":
    case "phone.invalidChars":
    case "phone.length":
    case "email.invalid":
      // Shared with doctors and staff: src/lib/validation/person-field-messages.ts
      return getPersonFieldMessage({ code, params }, "patient");
    case "gender.required":
      return "Select a gender option.";
    case "dateOfBirth.required":
      return "Enter the date of birth.";
    case "dateOfBirth.invalid":
      return "Enter a valid date.";
    case "dateOfBirth.future":
      return "Date of birth cannot be in the future.";
    case "dateOfBirth.tooOld":
      return `Check the year: this would make the patient over ${params?.max ?? 130}.`;
    default: {
      const unhandled: never = code;
      return unhandled;
    }
  }
}

/** English wording for data-layer problems (see PatientResult in types.ts). */
export function getPatientErrorMessage({ code }: PatientError): string {
  switch (code) {
    case "patient.notFound":
      return "This patient record no longer exists. Nothing was changed.";
    case "patient.archived":
      return "This patient is archived, so their details can't be edited. Restore the patient first.";
    default: {
      const unhandled: never = code;
      return unhandled;
    }
  }
}
