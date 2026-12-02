import { useCallback, useMemo } from "react";
import { useDemoData } from "@/lib/demo-store/demo-data-provider";
import { UPCOMING_STATUSES } from "@/features/appointments/types";
import type { Patient, PatientInput, PatientResult } from "./types";
import { createId } from "./utils";

/** How a patient's appointments break down: total, and visits still to come. */
export interface PatientAppointmentSummary {
  total: number;
  /** Scheduled or confirmed. */
  upcoming: number;
}

/**
 * Patient records for ONE clinic (tenant), INCLUDING archived ones: old
 * appointments still need to show their patient's name. Use isArchived() /
 * isPatientBookable() from ./utils to decide what to list or allow.
 *
 * DEMO ONLY: records live in the shared demo store (React state), so they are
 * NOT saved anywhere. Reloading the page restores the sample patients. The
 * store is shared so that other modules (Appointments) see the same patients.
 * See src/lib/demo-store/demo-data-provider.tsx.
 *
 * Like useAppointments, this hook is the data layer and enforces the rules a
 * database would:
 *   * patients are never deleted, only archived, so appointment history is
 *     never broken (foreign key with ON DELETE RESTRICT);
 *   * a Patient ID is issued once per clinic and never reused (a sequence);
 *   * every write returns a PatientResult instead of failing silently.
 *
 * Tenant scoping: the hook is told which clinic it works for. It only returns
 * that clinic's patients, stamps `clinicId` on new ones, and refuses to edit or
 * archive another clinic's record even if handed its ID. This shapes the code
 * the way the real system will work, but it is NOT security: the browser can
 * be tampered with. Real isolation is enforced by the database (Row Level
 * Security on clinic_id) and a server-resolved session.
 *
 * Components use only the values returned here. When the database phase
 * starts, this hook is the one place that changes (state -> Supabase calls).
 */
export function usePatients(clinicId: string) {
  const { allPatients, setAllPatients, allAppointments, issuePatientNumber } = useDemoData();

  const patients = useMemo(
    () => allPatients.filter((patient) => patient.clinicId === clinicId),
    [allPatients, clinicId],
  );

  /** Always succeeds in the demo; returns a result like every other write. */
  const addPatient = useCallback(
    (input: PatientInput): { ok: true; patient: Patient } => {
      const patient: Patient = {
        ...input,
        id: createId(),
        clinicId,
        patientNumber: issuePatientNumber(clinicId),
        registeredAt: new Date().toISOString(),
      };
      setAllPatients((current) => [patient, ...current]);
      return { ok: true, patient };
    },
    [clinicId, issuePatientNumber, setAllPatients],
  );

  /**
   * Applies `changes` to one of THIS clinic's records; notFound if it isn't one of ours.
   * The change is applied inside the state updater, to the latest version of the record,
   * so two writes in a row (e.g. archive then restore) can't overwrite each other.
   */
  const write = useCallback(
    (id: string, changes: (existing: Patient) => Patient): PatientResult => {
      const existing = patients.find((patient) => patient.id === id);
      if (!existing) return { ok: false, error: { code: "patient.notFound" } };
      // id, clinicId, patientNumber and registeredAt are kept, so appointments keep pointing here.
      const apply = (record: Patient): Patient => ({
        ...changes(record),
        id: record.id,
        clinicId: record.clinicId,
        patientNumber: record.patientNumber,
        registeredAt: record.registeredAt,
      });
      setAllPatients((current) =>
        current.map((patient) => (patient.id === id && patient.clinicId === clinicId ? apply(patient) : patient)),
      );
      return { ok: true, patient: apply(existing) };
    },
    [clinicId, patients, setAllPatients],
  );

  /** Archived records are read-only: restore the patient first. */
  const updatePatient = useCallback(
    (id: string, input: PatientInput): PatientResult => {
      const existing = patients.find((patient) => patient.id === id);
      if (existing?.archivedAt !== undefined) return { ok: false, error: { code: "patient.archived" } };
      return write(id, (record) => ({ ...record, ...input }));
    },
    [patients, write],
  );

  /**
   * Archives a patient instead of deleting them. The record, its Patient ID
   * and ALL of its appointments are kept exactly as they are (upcoming ones
   * too: staff decide whether to cancel them). An archived patient can't be
   * booked for new appointments. Archiving twice keeps the first date.
   */
  const archivePatient = useCallback(
    (id: string): PatientResult =>
      write(id, (existing) => ({ ...existing, archivedAt: existing.archivedAt ?? new Date().toISOString() })),
    [write],
  );

  /** Takes a patient out of the archive. Their status (active / inactive) is unchanged. */
  const restorePatient = useCallback(
    (id: string): PatientResult =>
      write(id, (existing) => {
        const { archivedAt: _archivedAt, ...rest } = existing; // eslint-disable-line @typescript-eslint/no-unused-vars
        return rest;
      }),
    [write],
  );

  /** This clinic's appointments (any status) for one patient. */
  const appointmentSummaryFor = useCallback(
    (patientId: string): PatientAppointmentSummary => {
      let total = 0;
      let upcoming = 0;
      for (const appointment of allAppointments) {
        if (appointment.patientId !== patientId || appointment.clinicId !== clinicId) continue;
        total += 1;
        if (UPCOMING_STATUSES.includes(appointment.status)) upcoming += 1;
      }
      return { total, upcoming };
    },
    [allAppointments, clinicId],
  );

  /** How many appointments (of any status) are booked for this patient. */
  const appointmentCountFor = useCallback(
    (patientId: string) => appointmentSummaryFor(patientId).total,
    [appointmentSummaryFor],
  );

  return {
    patients,
    addPatient,
    updatePatient,
    archivePatient,
    restorePatient,
    appointmentCountFor,
    appointmentSummaryFor,
  };
}
