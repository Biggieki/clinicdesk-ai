import type { PersonFieldError, PersonFieldErrorCode } from "./person-fields";

/**
 * English wording for the shared person-field codes (see person-fields.ts).
 * `noun` personalises the one message that names the record type:
 * "Enter the patient's full name." / "Enter the doctor's full name."
 */
export function getPersonFieldMessage(
  { code, params }: PersonFieldError<PersonFieldErrorCode>,
  noun: string,
): string {
  switch (code) {
    case "fullName.required":
      return `Enter the ${noun}'s full name.`;
    case "fullName.tooShort":
      return `Full name must be at least ${params?.min ?? 2} characters.`;
    case "fullName.tooLong":
      return `Full name must be ${params?.max ?? 100} characters or fewer.`;
    case "fullName.invalidChars":
      return "Full name can only contain letters, spaces, hyphens, apostrophes and full stops.";
    case "phone.required":
      return "Enter a phone number.";
    case "phone.invalidChars":
      return "Use only digits, spaces, +, -, ( and ).";
    case "phone.length":
      return `A phone number needs between ${params?.min ?? 7} and ${params?.max ?? 15} digits.`;
    case "email.required":
      return "Enter an email address.";
    case "email.invalid":
      return "Enter a valid email address, like name@example.com.";
    default: {
      const unhandled: never = code;
      return unhandled;
    }
  }
}

/** True when `code` is one of the shared person-field codes. */
export function isPersonFieldCode(code: string): code is PersonFieldErrorCode {
  return /^(fullName|phone|email)\.(required|tooShort|tooLong|invalidChars|length|invalid)$/.test(code);
}
