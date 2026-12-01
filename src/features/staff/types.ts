import type { PersonFieldError, PersonFieldErrorCode } from "@/lib/validation/person-fields";

/** Departments for the form's list and the filter. Stored as plain text. */
export const DEPARTMENTS = [
  "Front Desk",
  "Nursing",
  "Laboratory",
  "Pharmacy",
  "Radiology",
  "Administration",
  "Finance",
  "Facilities",
] as const;

export const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
};

/**
 * Employment status. "Inactive" means the person no longer works here: the
 * record is kept for reference instead of being deleted.
 */
export const EMPLOYMENT_STATUSES = ["active", "on_leave", "inactive"] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export const EMPLOYMENT_STATUS_LABELS: Record<EmploymentStatus, string> = {
  active: "Active",
  on_leave: "On leave",
  inactive: "Inactive",
};

export const MAX_JOB_TITLE_LENGTH = 60;

/** Everything a staff member types in about a colleague (after validation). */
export interface StaffInput {
  fullName: string;
  /** e.g. "Receptionist", "Senior Nurse". */
  jobTitle: string;
  department: string;
  /** Work email, lower-cased. Unique within the clinic. */
  email: string;
  phone: string;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  /** Optional calendar date (YYYY-MM-DD): empty string when not provided. */
  startDate: string;
}

/** A stored staff profile. Staff are not doctors: they can't be booked for appointments. */
export interface StaffMember extends StaffInput {
  /** Opaque unique identifier (UUID). */
  id: string;
  /** The clinic (tenant) that employs them. */
  clinicId: string;
}

export type StaffFormValues = StaffInput;

export const EMPTY_STAFF_FORM: StaffFormValues = {
  fullName: "",
  jobTitle: "",
  department: "",
  email: "",
  phone: "",
  employmentType: "full_time",
  employmentStatus: "active",
  startDate: "",
};

export type StaffErrorCode =
  | PersonFieldErrorCode
  | "email.duplicate"
  | "jobTitle.required"
  | "jobTitle.tooLong"
  | "department.required"
  | "startDate.invalid"
  | "staff.notFound";

export type StaffError = PersonFieldError<StaffErrorCode>;

export type StaffFormErrors = Partial<Record<keyof StaffFormValues, StaffError>>;
