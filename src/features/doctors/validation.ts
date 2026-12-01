import {
  normalizeEmail,
  normalizeName,
  validateEmail,
  validateFullName,
  validatePhone,
} from "@/lib/validation/person-fields";
import {
  MAX_QUALIFICATIONS_LENGTH,
  MAX_YEARS_OF_EXPERIENCE,
  WEEKDAYS,
  type Doctor,
  type DoctorError,
  type DoctorFormErrors,
  type DoctorFormValues,
  type DoctorInput,
} from "./types";

export type DoctorParseResult =
  | { success: true; data: DoctorInput }
  | { success: false; errors: DoctorFormErrors };

export interface DoctorFormContext {
  /** This clinic's doctors, for the "email / licence already used" checks. */
  doctors: readonly Doctor[];
  /** Set when editing, so the doctor isn't a duplicate of itself. */
  editingId?: string;
}

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
// Letters, digits and the separators licence numbers commonly use: "MED-20431", "GMC/7781234".
const LICENSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\-/. ]{2,29}$/;
const MAX_SPECIALTY_LENGTH = 60;

/**
 * Licence numbers are compared without case, spaces or separators, so
 * "med-20431", "MED 20431" and "MED20431" count as the same licence.
 */
export function licenseKey(value: string): string {
  return value.replace(/[\s\-/.]+/g, "").toUpperCase();
}

/**
 * Uniqueness rules: two doctors of one clinic can't share an email address or
 * a licence number. Used by the form AND by the data hook (which is what a
 * database unique index would do).
 */
export function findDoctorDuplicates(
  doctors: readonly Doctor[],
  candidate: Pick<DoctorInput, "email" | "licenseNumber">,
  ignoreId?: string,
): { email?: DoctorError; licenseNumber?: DoctorError } {
  const others = doctors.filter((doctor) => doctor.id !== ignoreId);
  const result: { email?: DoctorError; licenseNumber?: DoctorError } = {};
  if (candidate.email && others.some((doctor) => doctor.email === normalizeEmail(candidate.email))) {
    result.email = { code: "email.duplicate" };
  }
  const key = licenseKey(candidate.licenseNumber);
  if (key && others.some((doctor) => licenseKey(doctor.licenseNumber) === key)) {
    result.licenseNumber = { code: "licenseNumber.duplicate" };
  }
  return result;
}

/**
 * Validates and normalises the doctor form. Pure: no React, no storage.
 *
 * Required: full name, specialisation, email, phone, licence number, at least
 * one working day, start and end of the working day (end after start).
 * Optional: qualifications, years of experience.
 *
 * Problems come back as codes (see DoctorErrorCode). The data hook repeats the
 * uniqueness checks, and a real database must enforce them with unique indexes.
 */
export function parseDoctorForm(values: DoctorFormValues, ctx: DoctorFormContext): DoctorParseResult {
  const fullName = normalizeName(values.fullName);
  const specialty = normalizeName(values.specialty);
  const email = normalizeEmail(values.email);
  const phone = values.phone.trim();
  const licenseNumber = normalizeName(values.licenseNumber).toUpperCase();
  const qualifications = normalizeName(values.qualifications);
  const years = values.yearsOfExperience.trim();
  // Keep the week in display order and drop anything unknown or repeated.
  const workingDays = WEEKDAYS.filter((day) => values.workingDays.includes(day));

  const errors: DoctorFormErrors = {};
  const set = (field: keyof DoctorFormValues, error: DoctorError | undefined) => {
    if (error) errors[field] = error;
  };
  const duplicates = findDoctorDuplicates(ctx.doctors, { email, licenseNumber }, ctx.editingId);

  set("fullName", validateFullName(fullName));

  if (!specialty) set("specialty", { code: "specialty.required" });
  else if (specialty.length > MAX_SPECIALTY_LENGTH) set("specialty", { code: "specialty.tooLong", params: { max: MAX_SPECIALTY_LENGTH } });

  set("email", validateEmail(email, { required: true }));
  if (!errors.email) set("email", duplicates.email);

  set("phone", validatePhone(phone));

  if (!licenseNumber) set("licenseNumber", { code: "licenseNumber.required" });
  else if (!LICENSE_PATTERN.test(licenseNumber)) set("licenseNumber", { code: "licenseNumber.invalid" });
  else set("licenseNumber", duplicates.licenseNumber);

  if (qualifications.length > MAX_QUALIFICATIONS_LENGTH) {
    set("qualifications", { code: "qualifications.tooLong", params: { max: MAX_QUALIFICATIONS_LENGTH } });
  }

  let yearsOfExperience: number | null = null;
  if (years) {
    const n = Number(years);
    if (!/^\d{1,2}$/.test(years) || n > MAX_YEARS_OF_EXPERIENCE) {
      set("yearsOfExperience", { code: "yearsOfExperience.invalid", params: { min: 0, max: MAX_YEARS_OF_EXPERIENCE } });
    } else {
      yearsOfExperience = n;
    }
  }

  if (workingDays.length === 0) set("workingDays", { code: "workingDays.required" });

  if (!values.workStart) set("workStart", { code: "workStart.required" });
  else if (!CLOCK_TIME.test(values.workStart)) set("workStart", { code: "workStart.invalid" });
  if (!values.workEnd) set("workEnd", { code: "workEnd.required" });
  else if (!CLOCK_TIME.test(values.workEnd)) set("workEnd", { code: "workEnd.invalid" });
  // "HH:mm" strings compare correctly as text. Overnight shifts are not supported yet.
  if (!errors.workStart && !errors.workEnd && values.workEnd <= values.workStart) {
    set("workEnd", { code: "workEnd.notAfterStart" });
  }

  if (Object.keys(errors).length > 0) return { success: false, errors };

  return {
    success: true,
    data: {
      fullName,
      specialty,
      email,
      phone,
      licenseNumber,
      qualifications,
      yearsOfExperience,
      workingDays,
      workingHours: { start: values.workStart, end: values.workEnd },
      availability: values.availability,
      status: values.status,
    },
  };
}
