import { getPersonFieldMessage, isPersonFieldCode } from "@/lib/validation/person-field-messages";
import type { StaffError } from "./types";

/** English wording for staff error codes. Name, phone and email wording is shared with patients and doctors. */
export function getStaffErrorMessage(error: StaffError): string {
  const { code, params } = error;
  if (isPersonFieldCode(code)) return getPersonFieldMessage({ code, params }, "staff member");

  switch (code) {
    case "email.duplicate":
      return "Another staff member already uses this email address.";
    case "jobTitle.required":
      return "Enter a job title.";
    case "jobTitle.tooLong":
      return `Job title must be ${params?.max ?? 60} characters or fewer.`;
    case "department.required":
      return "Choose a department.";
    case "startDate.invalid":
      return "Enter a valid date, or leave it empty.";
    case "staff.notFound":
      return "This staff profile no longer exists.";
    default: {
      const unhandled: never = code;
      return unhandled;
    }
  }
}
