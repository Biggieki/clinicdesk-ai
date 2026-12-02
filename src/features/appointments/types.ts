import type { Weekday } from "@/features/doctors/types";

export const APPOINTMENT_STATUSES = ["scheduled", "confirmed", "completed", "no_show", "cancelled"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled",
  confirmed: "Confirmed",
  completed: "Completed",
  no_show: "No-show",
  cancelled: "Cancelled",
};

/**
 * Statuses that occupy the doctor's time. A cancelled appointment frees the
 * slot, and so does a no-show (the doctor was idle). A completed visit still
 * counts: the doctor really was busy then.
 */
export const BLOCKING_STATUSES: readonly AppointmentStatus[] = ["scheduled", "confirmed", "completed"];

/**
 * Statuses of an appointment that is still going to happen. Only these need a
 * doctor who is active, not on leave and working at that time. Completed,
 * no-show and cancelled appointments are history and are never re-checked,
 * so deactivating a doctor can't break them.
 */
export const UPCOMING_STATUSES: readonly AppointmentStatus[] = ["scheduled", "confirmed"];

export const DURATION_OPTIONS = [15, 30, 45, 60, 90] as const;

export const MAX_REASON_LENGTH = 200;

/** What a staff member decides when booking (after validation). */
export interface AppointmentDetails {
  /** References Patient.id (the opaque ID, never the display number). */
  patientId: string;
  /** References Doctor.id. */
  doctorId: string;
  /**
   * The moment the appointment starts: ISO 8601 timestamp in UTC.
   * Staff enter wall-clock time at the clinic; the form converts it.
   */
  startsAt: string;
  durationMinutes: number;
  /** Optional: empty string when not provided. */
  reason: string;
}

export interface Appointment extends AppointmentDetails {
  /** Opaque unique identifier (UUID). */
  id: string;
  /** The clinic (tenant) that owns this record. */
  clinicId: string;
  status: AppointmentStatus;
  /** ISO 8601 timestamp in UTC. */
  createdAt: string;
}

/** Raw form state: everything is a string, as it comes from inputs. */
export interface AppointmentFormValues {
  patientId: string;
  doctorId: string;
  /** Wall-clock date at the clinic, YYYY-MM-DD. */
  date: string;
  /** Wall-clock time at the clinic, HH:mm (24-hour). */
  time: string;
  durationMinutes: string;
  reason: string;
}

export const EMPTY_APPOINTMENT_FORM: AppointmentFormValues = {
  patientId: "",
  doctorId: "",
  date: "",
  time: "",
  durationMinutes: "30",
  reason: "",
};

/**
 * Problems are reported as codes (+ data), never as English sentences.
 * Wording lives in validation-messages.ts.
 */
export type AppointmentErrorCode =
  | "patientId.required"
  | "patientId.notFound"
  | "patientId.inactive"
  | "patientId.archived"
  | "doctorId.required"
  | "doctorId.notFound"
  | "doctorId.inactive"
  | "doctorId.onLeave"
  | "date.required"
  | "date.invalid"
  | "date.past"
  | "date.notWorkingDay"
  | "time.required"
  | "time.invalid"
  | "time.nonexistent"
  | "time.outsideWorkingHours"
  | "durationMinutes.invalid"
  | "reason.tooLong"
  | "slot.conflict"
  | "appointment.notFound";

export interface AppointmentError {
  code: AppointmentErrorCode;
  params?: {
    max?: number;
    /** For slot.conflict: the existing appointment that is in the way (UTC timestamps). */
    conflictStartsAt?: string;
    conflictEndsAt?: string;
    /** For date.notWorkingDay: the day that was chosen and the days the doctor works. */
    day?: Weekday;
    workingDays?: readonly Weekday[];
    /** For time.outsideWorkingHours: the doctor's hours, wall-clock "HH:mm" at the clinic. */
    workStart?: string;
    workEnd?: string;
  };
}

export type AppointmentFormErrors = Partial<Record<keyof AppointmentFormValues, AppointmentError>>;
