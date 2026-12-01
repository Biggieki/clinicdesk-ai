import {
  normalizeEmail,
  normalizeName,
  validateEmail,
  validateFullName,
  validatePhone,
} from "@/lib/validation/person-fields";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  MAX_JOB_TITLE_LENGTH,
  type StaffError,
  type StaffFormErrors,
  type StaffFormValues,
  type StaffInput,
  type StaffMember,
} from "./types";

export type StaffParseResult =
  | { success: true; data: StaffInput }
  | { success: false; errors: StaffFormErrors };

export interface StaffFormContext {
  /** This clinic's staff, for the "email already used" check. */
  staff: readonly StaffMember[];
  /** Set when editing, so the record isn't a duplicate of itself. */
  editingId?: string;
}

/** Two staff profiles of one clinic can't share an email address. Used by the form and the data hook. */
export function findStaffEmailDuplicate(
  staff: readonly StaffMember[],
  email: string,
  ignoreId?: string,
): StaffError | undefined {
  const normalized = normalizeEmail(email);
  if (!normalized) return undefined;
  return staff.some((member) => member.id !== ignoreId && member.email === normalized)
    ? { code: "email.duplicate" }
    : undefined;
}

function isRealCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day && year >= 1900;
}

/**
 * Validates and normalises the staff form. Pure: no React, no storage.
 * Required: full name, job title, department, email, phone.
 * Optional: start date (a future date is fine: someone who starts next month).
 */
export function parseStaffForm(values: StaffFormValues, ctx: StaffFormContext): StaffParseResult {
  const fullName = normalizeName(values.fullName);
  const jobTitle = normalizeName(values.jobTitle);
  const department = normalizeName(values.department);
  const email = normalizeEmail(values.email);
  const phone = values.phone.trim();
  const startDate = values.startDate.trim();

  const errors: StaffFormErrors = {};
  const set = (field: keyof StaffFormValues, error: StaffError | undefined) => {
    if (error) errors[field] = error;
  };

  set("fullName", validateFullName(fullName));
  if (!jobTitle) set("jobTitle", { code: "jobTitle.required" });
  else if (jobTitle.length > MAX_JOB_TITLE_LENGTH) set("jobTitle", { code: "jobTitle.tooLong", params: { max: MAX_JOB_TITLE_LENGTH } });
  if (!department) set("department", { code: "department.required" });
  set("email", validateEmail(email, { required: true }));
  if (!errors.email) set("email", findStaffEmailDuplicate(ctx.staff, email, ctx.editingId));
  set("phone", validatePhone(phone));
  if (startDate && !isRealCalendarDate(startDate)) set("startDate", { code: "startDate.invalid" });

  // Selects can only produce known values, but data can arrive from elsewhere later.
  const employmentType = EMPLOYMENT_TYPES.includes(values.employmentType) ? values.employmentType : "full_time";
  const employmentStatus = EMPLOYMENT_STATUSES.includes(values.employmentStatus) ? values.employmentStatus : "active";

  if (Object.keys(errors).length > 0) return { success: false, errors };
  return {
    success: true,
    data: { fullName, jobTitle, department, email, phone, employmentType, employmentStatus, startDate },
  };
}
