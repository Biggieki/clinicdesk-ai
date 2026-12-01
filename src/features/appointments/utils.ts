import { utcToZonedParts } from "@/lib/datetime";
import type { Doctor } from "@/features/doctors/types";
import type { Patient } from "@/features/patients/types";
import type { Appointment, AppointmentFormValues, AppointmentStatus } from "./types";

/** An appointment joined with the records it points at, ready to display. */
export interface AppointmentRow {
  appointment: Appointment;
  /** undefined only if the data is inconsistent; the UI shows a placeholder. */
  patient: Patient | undefined;
  doctor: Doctor | undefined;
}

export function buildRows(
  appointments: readonly Appointment[],
  patients: readonly Patient[],
  doctors: readonly Doctor[],
): AppointmentRow[] {
  const patientById = new Map(patients.map((patient) => [patient.id, patient]));
  const doctorById = new Map(doctors.map((doctor) => [doctor.id, doctor]));
  return appointments.map((appointment) => ({
    appointment,
    patient: patientById.get(appointment.patientId),
    doctor: doctorById.get(appointment.doctorId),
  }));
}

export interface AppointmentFilters {
  query: string;
  status: AppointmentStatus | "all";
  doctorId: string | "all";
  /** A calendar date at the clinic (YYYY-MM-DD), or "" for any date. */
  date: string;
}

export const NO_FILTERS: AppointmentFilters = { query: "", status: "all", doctorId: "all", date: "" };

export function hasActiveFilters(filters: AppointmentFilters): boolean {
  return filters.query.trim() !== "" || filters.status !== "all" || filters.doctorId !== "all" || filters.date !== "";
}

/**
 * Search words must each match the patient's name or patient number, the
 * doctor's name or specialty, or the reason. ("ahmed amina", "cd-1006", "skin")
 */
function matchesQuery(row: AppointmentRow, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = [
    row.patient?.fullName,
    row.patient?.patientNumber,
    row.doctor?.fullName,
    row.doctor?.specialty,
    row.appointment.reason,
  ].filter(Boolean).join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
}

export function filterRows(
  rows: readonly AppointmentRow[],
  filters: AppointmentFilters,
  timeZone: string,
): AppointmentRow[] {
  return rows.filter((row) => {
    if (filters.status !== "all" && row.appointment.status !== filters.status) return false;
    if (filters.doctorId !== "all" && row.appointment.doctorId !== filters.doctorId) return false;
    if (filters.date !== "" && utcToZonedParts(row.appointment.startsAt, timeZone)?.date !== filters.date) return false;
    return matchesQuery(row, filters.query);
  });
}

/** Stored appointment -> form values, with the start shown as wall-clock time at the clinic. */
export function appointmentToFormValues(appointment: Appointment, timeZone: string): AppointmentFormValues {
  const wall = utcToZonedParts(appointment.startsAt, timeZone);
  return {
    patientId: appointment.patientId,
    doctorId: appointment.doctorId,
    date: wall?.date ?? "",
    time: wall?.time ?? "",
    durationMinutes: String(appointment.durationMinutes),
    reason: appointment.reason,
  };
}
