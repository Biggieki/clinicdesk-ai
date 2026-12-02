import { useCallback, useMemo } from "react";
import { useDemoData } from "@/lib/demo-store/demo-data-provider";
import { createId } from "@/lib/ids";
import { clinicTimeZone } from "@/lib/tenant/current-clinic";
import {
  checkDoctorAvailability,
  checkPatientBookable,
  conflictError,
  findConflict,
  needsAvailabilityCheck,
  needsPatientCheck,
} from "./scheduling";
import {
  BLOCKING_STATUSES,
  type Appointment,
  type AppointmentDetails,
  type AppointmentError,
  type AppointmentStatus,
} from "./types";

export type AppointmentResult =
  | { ok: true; appointment: Appointment }
  | { ok: false; error: AppointmentError };

/**
 * Appointments of ONE clinic, soonest first.
 *
 * DEMO ONLY: records live in the shared demo store (React state), so they are
 * NOT saved anywhere. See src/lib/demo-store/demo-data-provider.tsx.
 *
 * The hook is the data layer, so it enforces the rules a database would
 * (the same way a foreign key or an exclusion constraint does):
 *   * the patient and doctor must exist in this clinic;
 *   * a new booking needs a patient who is active and not archived (checked
 *     when it is new, given another patient, or un-cancelled);
 *   * an upcoming booking needs a doctor who is active, not on leave, and
 *     working at that time (checked when it is new, moved, given another
 *     doctor, or un-cancelled; history is never re-checked);
 *   * an active appointment may not overlap another active one of the same doctor.
 * Every write returns a result instead of throwing. Clinic scoping here is NOT
 * security: real isolation is Row Level Security in the database.
 *
 * Database phase: this hook is the one place that changes (state -> Supabase calls).
 */
export function useAppointments(
  clinicId: string,
  /**
   * The clinic's IANA time zone: working hours are wall-clock times there.
   * Defaults to the time zone of THIS clinic (`clinicId`), looked up in the
   * clinic registry; the database phase will read it from the clinic record.
   * (It used to default to the *current* clinic's, which is wrong for any other clinic.)
   */
  timeZone?: string,
) {
  const zone = timeZone ?? clinicTimeZone(clinicId);
  const { allAppointments, setAllAppointments, allPatients, allDoctors } = useDemoData();

  const appointments = useMemo(
    () =>
      allAppointments
        .filter((appointment) => appointment.clinicId === clinicId)
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id.localeCompare(b.id)),
    [allAppointments, clinicId],
  );

  /** Existence, doctor-availability and double-booking checks shared by every write. */
  const check = useCallback(
    (details: AppointmentDetails, status: AppointmentStatus, previous?: Appointment): AppointmentError | null => {
      const ignoreId = previous?.id;
      const patient = allPatients.find((p) => p.id === details.patientId && p.clinicId === clinicId);
      if (!patient) {
        return { code: "patientId.notFound" };
      }
      if (needsPatientCheck({ ...details, status }, previous)) {
        const problem = checkPatientBookable(patient);
        if (problem) return problem;
      }
      const doctor = allDoctors.find((d) => d.id === details.doctorId && d.clinicId === clinicId);
      if (!doctor) {
        return { code: "doctorId.notFound" };
      }
      if (needsAvailabilityCheck({ ...details, status }, previous)) {
        const problem = checkDoctorAvailability(doctor, details, zone);
        if (problem) return problem;
      }
      if (BLOCKING_STATUSES.includes(status)) {
        const conflict = findConflict(appointments, details, ignoreId);
        if (conflict) return conflictError(conflict);
      }
      return null;
    },
    [allPatients, allDoctors, appointments, clinicId, zone],
  );

  const addAppointment = useCallback(
    (details: AppointmentDetails): AppointmentResult => {
      const error = check(details, "scheduled");
      if (error) return { ok: false, error };
      const appointment: Appointment = {
        ...details,
        id: createId(),
        clinicId,
        status: "scheduled",
        createdAt: new Date().toISOString(),
      };
      setAllAppointments((current) => [...current, appointment]);
      return { ok: true, appointment };
    },
    [check, clinicId, setAllAppointments],
  );

  const updateAppointment = useCallback(
    (id: string, details: AppointmentDetails): AppointmentResult => {
      const existing = appointments.find((appointment) => appointment.id === id);
      if (!existing) return { ok: false, error: { code: "appointment.notFound" } };
      const error = check(details, existing.status, existing);
      if (error) return { ok: false, error };
      const updated: Appointment = { ...existing, ...details };
      setAllAppointments((current) =>
        current.map((appointment) =>
          appointment.id === id && appointment.clinicId === clinicId ? updated : appointment,
        ),
      );
      return { ok: true, appointment: updated };
    },
    [appointments, check, clinicId, setAllAppointments],
  );

  /** Changing status can re-occupy a slot (e.g. un-cancelling), so it re-checks for conflicts. */
  const changeStatus = useCallback(
    (id: string, status: AppointmentStatus): AppointmentResult => {
      const existing = appointments.find((appointment) => appointment.id === id);
      if (!existing) return { ok: false, error: { code: "appointment.notFound" } };
      const error = check(existing, status, existing);
      if (error) return { ok: false, error };
      const updated: Appointment = { ...existing, status };
      setAllAppointments((current) =>
        current.map((appointment) =>
          appointment.id === id && appointment.clinicId === clinicId ? updated : appointment,
        ),
      );
      return { ok: true, appointment: updated };
    },
    [appointments, check, clinicId, setAllAppointments],
  );

  return { appointments, addAppointment, updateAppointment, changeStatus };
}
