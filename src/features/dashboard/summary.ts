import { utcToZonedParts } from "@/lib/datetime";
import { UPCOMING_STATUSES, type Appointment } from "@/features/appointments/types";
import type { Patient } from "@/features/patients/types";
import { isArchived } from "@/features/patients/utils";

/**
 * Pure calculations behind the Overview dashboard. Every number shown there
 * comes from the demo store through these functions: nothing is hard-coded.
 * Pass ONE clinic's records (from the data hooks) and that clinic's time zone.
 */

/** The calendar date (YYYY-MM-DD) an appointment starts on, at the clinic. */
function clinicDateOf(appointment: Appointment, timeZone: string): string | undefined {
  return utcToZonedParts(appointment.startsAt, timeZone)?.date;
}

const bySoonest = (a: Appointment, b: Appointment) =>
  Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id.localeCompare(b.id);

/** Appointments on `today` (clinic time), soonest first. Cancelled ones are left out. */
export function appointmentsOn(appointments: readonly Appointment[], today: string, timeZone: string): Appointment[] {
  return appointments
    .filter((appointment) => appointment.status !== "cancelled" && clinicDateOf(appointment, timeZone) === today)
    .sort(bySoonest);
}

/** Scheduled or confirmed appointments from `today` (clinic time) onwards, soonest first. */
export function upcomingFrom(appointments: readonly Appointment[], today: string, timeZone: string): Appointment[] {
  return appointments
    .filter((appointment) => {
      const date = clinicDateOf(appointment, timeZone);
      return UPCOMING_STATUSES.includes(appointment.status) && date !== undefined && date >= today;
    })
    .sort(bySoonest);
}

export interface DaySummary {
  /** Not cancelled. */
  booked: number;
  completed: number;
  /** Scheduled or confirmed: still expected today. */
  upcoming: number;
  noShow: number;
  /** Completed as a whole percentage of booked (0 when nothing is booked). */
  completedPercent: number;
}

export function summarizeDay(appointments: readonly Appointment[], today: string, timeZone: string): DaySummary {
  const day = appointmentsOn(appointments, today, timeZone);
  const completed = day.filter((a) => a.status === "completed").length;
  const upcoming = day.filter((a) => UPCOMING_STATUSES.includes(a.status)).length;
  const noShow = day.filter((a) => a.status === "no_show").length;
  return {
    booked: day.length,
    completed,
    upcoming,
    noShow,
    completedPercent: day.length === 0 ? 0 : Math.round((completed / day.length) * 100),
  };
}

/** Patients in use (not archived), newest registration first. */
export function recentPatients(patients: readonly Patient[], limit: number): Patient[] {
  return patients
    .filter((patient) => !isArchived(patient))
    .sort((a, b) => Date.parse(b.registeredAt) - Date.parse(a.registeredAt) || a.id.localeCompare(b.id))
    .slice(0, limit);
}
