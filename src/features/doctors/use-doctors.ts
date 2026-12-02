import { useCallback, useMemo } from "react";
import { useDemoData } from "@/lib/demo-store/demo-data-provider";
import { createId } from "@/lib/ids";
import type { AppointmentStatus } from "@/features/appointments/types";
import type { Doctor, DoctorError, DoctorInput, DoctorStatus } from "./types";
import { findDoctorDuplicates } from "./validation";

export type DoctorResult = { ok: true; doctor: Doctor } | { ok: false; error: DoctorError };

/** How a doctor's appointments break down by status. */
export interface DoctorAppointmentSummary {
  total: number;
  /** Scheduled or confirmed: visits that are still going to happen. */
  upcoming: number;
  /** Completed, no-show or cancelled: history that must be kept. */
  past: number;
  byStatus: Record<AppointmentStatus, number>;
}

const sortByName = (a: Doctor, b: Doctor) => a.fullName.localeCompare(b.fullName);

/**
 * Doctors of ONE clinic, sorted by name, INCLUDING inactive ones (old
 * appointments still need to show their doctor's name). Read-only: used by
 * the Appointments page and the dashboard. Use isBookable() to decide who
 * can take NEW bookings.
 *
 * Database phase: this hook is the only thing that changes.
 */
export function useDoctors(clinicId: string): Doctor[] {
  const { allDoctors } = useDemoData();
  return useMemo(
    () => allDoctors.filter((doctor) => doctor.clinicId === clinicId).sort(sortByName),
    [allDoctors, clinicId],
  );
}

/**
 * Doctor management for ONE clinic (the /doctors page).
 *
 * DEMO ONLY: records live in the shared demo store (React state), so they are
 * NOT saved anywhere. See src/lib/demo-store/demo-data-provider.tsx.
 *
 * Like useAppointments, this hook is the data layer and enforces the rules a
 * database would:
 *   * email and licence number are unique within the clinic (unique index);
 *   * a doctor who has ANY appointment can't be deleted (foreign key with
 *     ON DELETE RESTRICT), only deactivated, so history is never broken;
 *   * an ID never changes, so every appointment keeps pointing at the right doctor.
 * Writes return a result instead of throwing.
 */
export function useManageDoctors(clinicId: string) {
  const { allDoctors, setAllDoctors, allAppointments } = useDemoData();
  const doctors = useDoctors(clinicId);

  const appointmentSummaryFor = useCallback(
    (doctorId: string): DoctorAppointmentSummary => {
      const byStatus: Record<AppointmentStatus, number> = {
        scheduled: 0, confirmed: 0, completed: 0, no_show: 0, cancelled: 0,
      };
      for (const appointment of allAppointments) {
        if (appointment.doctorId === doctorId && appointment.clinicId === clinicId) byStatus[appointment.status] += 1;
      }
      const upcoming = byStatus.scheduled + byStatus.confirmed;
      const past = byStatus.completed + byStatus.no_show + byStatus.cancelled;
      return { total: upcoming + past, upcoming, past, byStatus };
    },
    [allAppointments, clinicId],
  );

  const addDoctor = useCallback(
    (input: DoctorInput): DoctorResult => {
      const clinicDoctors = allDoctors.filter((doctor) => doctor.clinicId === clinicId);
      const duplicate = findDoctorDuplicates(clinicDoctors, input);
      const error = duplicate.email ?? duplicate.licenseNumber;
      if (error) return { ok: false, error };
      const doctor: Doctor = { ...input, workingDays: [...input.workingDays], id: createId(), clinicId };
      setAllDoctors((current) => [...current, doctor]);
      return { ok: true, doctor };
    },
    [allDoctors, clinicId, setAllDoctors],
  );

  const updateDoctor = useCallback(
    (id: string, input: DoctorInput): DoctorResult => {
      const existing = doctors.find((doctor) => doctor.id === id);
      if (!existing) return { ok: false, error: { code: "doctor.notFound" } };
      const duplicate = findDoctorDuplicates(doctors, input, id);
      const error = duplicate.email ?? duplicate.licenseNumber;
      if (error) return { ok: false, error };
      // id and clinicId are kept, so appointments keep pointing at this doctor.
      const updated: Doctor = { ...existing, ...input, workingDays: [...input.workingDays] };
      setAllDoctors((current) =>
        current.map((doctor) => (doctor.id === id && doctor.clinicId === clinicId ? updated : doctor)),
      );
      return { ok: true, doctor: updated };
    },
    [clinicId, doctors, setAllDoctors],
  );

  /** Deactivate (or reactivate). Appointments are left exactly as they are. */
  const setDoctorStatus = useCallback(
    (id: string, status: DoctorStatus): DoctorResult => {
      const existing = doctors.find((doctor) => doctor.id === id);
      if (!existing) return { ok: false, error: { code: "doctor.notFound" } };
      const updated: Doctor = { ...existing, status };
      setAllDoctors((current) =>
        current.map((doctor) => (doctor.id === id && doctor.clinicId === clinicId ? updated : doctor)),
      );
      return { ok: true, doctor: updated };
    },
    [clinicId, doctors, setAllDoctors],
  );

  /**
   * Permanently removes a doctor. Only allowed when NO appointment of this
   * clinic, of any status, references them (e.g. a profile created by mistake). Otherwise it is
   * refused and the doctor should be deactivated instead.
   */
  const deleteDoctor = useCallback(
    (id: string): DoctorResult => {
      const existing = doctors.find((doctor) => doctor.id === id);
      if (!existing) return { ok: false, error: { code: "doctor.notFound" } };
      // Only THIS clinic's appointments count, the same scope as appointmentSummaryFor.
      // Another clinic's records must never block (or reveal anything about) this clinic's doctors.
      if (allAppointments.some((appointment) => appointment.doctorId === id && appointment.clinicId === clinicId)) {
        return { ok: false, error: { code: "doctor.hasAppointments" } };
      }
      setAllDoctors((current) => current.filter((doctor) => !(doctor.id === id && doctor.clinicId === clinicId)));
      return { ok: true, doctor: existing };
    },
    [allAppointments, clinicId, doctors, setAllDoctors],
  );

  return { doctors, addDoctor, updateDoctor, setDoctorStatus, deleteDoctor, appointmentSummaryFor };
}
