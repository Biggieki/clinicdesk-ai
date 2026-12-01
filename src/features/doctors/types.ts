import type { PersonFieldError, PersonFieldErrorCode } from "@/lib/validation/person-fields";

// ---------------------------------------------------------------------------
// Working week
// ---------------------------------------------------------------------------

/** Days of the week, in the order they are shown. Stored as these short codes. */
export const WEEKDAYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const WEEKDAY_SHORT_LABELS: Record<Weekday, string> = {
  sat: "Sat", sun: "Sun", mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri",
};

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  sat: "Saturday", sun: "Sunday", mon: "Monday", tue: "Tuesday",
  wed: "Wednesday", thu: "Thursday", fri: "Friday",
};

/** JavaScript's Date#getUTCDay() numbering (0 = Sunday) -> our weekday code. */
export const WEEKDAY_BY_JS_DAY: readonly Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/**
 * The doctor's regular hours, as wall-clock times AT THE CLINIC ("08:00",
 * "17:00", 24-hour). They are not moments in time, so they are not stored in
 * UTC: 08:00 means 08:00 in the clinic's time zone on every working day.
 */
export interface WorkingHours {
  start: string;
  end: string;
}

// ---------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------

/**
 * Record status. An INACTIVE doctor has left or is suspended: the profile and
 * every past appointment are kept, but no new appointments can be booked.
 * This is how a doctor is "removed" once they have appointment history.
 */
export const DOCTOR_STATUSES = ["active", "inactive"] as const;
export type DoctorStatus = (typeof DOCTOR_STATUSES)[number];

export const DOCTOR_STATUS_LABELS: Record<DoctorStatus, string> = {
  active: "Active",
  inactive: "Inactive",
};

/**
 * Day-to-day availability of an ACTIVE doctor. "On leave" is temporary
 * (holiday, training): new bookings are paused, existing ones are kept.
 */
export const DOCTOR_AVAILABILITIES = ["available", "on_leave"] as const;
export type DoctorAvailability = (typeof DOCTOR_AVAILABILITIES)[number];

export const AVAILABILITY_LABELS: Record<DoctorAvailability, string> = {
  available: "Available",
  on_leave: "On leave",
};

/** Suggested specialisations for the form's list. Stored as plain text. */
export const SPECIALTIES = [
  "General Practice",
  "Internal Medicine",
  "Pediatrics",
  "Obstetrics & Gynecology",
  "Cardiology",
  "Dermatology",
  "Dentistry",
  "Orthopedics",
  "Ophthalmology",
  "ENT (Ear, Nose & Throat)",
  "Neurology",
  "Psychiatry",
  "Radiology",
  "Other",
] as const;

export const MAX_QUALIFICATIONS_LENGTH = 150;
export const MAX_YEARS_OF_EXPERIENCE = 70;

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

/** Everything a staff member types in about a doctor (after validation). */
export interface DoctorInput {
  /** Display name including title, e.g. "Dr. Layla Ismail". Shown on every booking. */
  fullName: string;
  /** Specialisation, e.g. "Cardiology". */
  specialty: string;
  /** Work email, lower-cased. Unique within the clinic. */
  email: string;
  phone: string;
  /** Medical licence / registration number. Unique within the clinic. */
  licenseNumber: string;
  /** Optional, free text, e.g. "MBBS, MD (Cardiology)". Empty string when not provided. */
  qualifications: string;
  /** Optional: null when not provided. */
  yearsOfExperience: number | null;
  /** At least one day. */
  workingDays: Weekday[];
  workingHours: WorkingHours;
  availability: DoctorAvailability;
  status: DoctorStatus;
}

/** A stored doctor: user input plus fields the system assigns. */
export interface Doctor extends DoctorInput {
  /** Opaque unique identifier (UUID). Appointments point at this, never at the name. */
  id: string;
  /** The clinic (tenant) the doctor works for. */
  clinicId: string;
}

/** Raw form state: text inputs are strings, the working days are a checkbox list. */
export interface DoctorFormValues {
  fullName: string;
  specialty: string;
  email: string;
  phone: string;
  licenseNumber: string;
  qualifications: string;
  yearsOfExperience: string;
  workingDays: Weekday[];
  workStart: string;
  workEnd: string;
  availability: DoctorAvailability;
  status: DoctorStatus;
}

export const EMPTY_DOCTOR_FORM: DoctorFormValues = {
  fullName: "",
  specialty: "",
  email: "",
  phone: "",
  licenseNumber: "",
  qualifications: "",
  yearsOfExperience: "",
  workingDays: ["sat", "sun", "mon", "tue", "wed"],
  workStart: "08:00",
  workEnd: "17:00",
  availability: "available",
  status: "active",
};

// ---------------------------------------------------------------------------
// Validation codes (wording lives in validation-messages.ts)
// ---------------------------------------------------------------------------

export type DoctorErrorCode =
  | PersonFieldErrorCode
  | "email.duplicate"
  | "specialty.required"
  | "specialty.tooLong"
  | "licenseNumber.required"
  | "licenseNumber.invalid"
  | "licenseNumber.duplicate"
  | "qualifications.tooLong"
  | "yearsOfExperience.invalid"
  | "workingDays.required"
  | "workStart.required"
  | "workStart.invalid"
  | "workEnd.required"
  | "workEnd.invalid"
  | "workEnd.notAfterStart"
  | "doctor.notFound"
  | "doctor.hasAppointments";

export type DoctorError = PersonFieldError<DoctorErrorCode>;

export type DoctorFormErrors = Partial<Record<keyof DoctorFormValues, DoctorError>>;
