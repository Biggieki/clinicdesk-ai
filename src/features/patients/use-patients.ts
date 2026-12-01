import { useCallback, useMemo } from "react";
import { useDemoData } from "@/lib/demo-store/demo-data-provider";
import type { Patient, PatientInput } from "./types";
import { createId, nextPatientNumber } from "./utils";

/**
 * Patient records for ONE clinic (tenant).
 *
 * DEMO ONLY: records live in the shared demo store (React state), so they are
 * NOT saved anywhere. Reloading the page restores the sample patients. The
 * store is shared so that other modules (Appointments) see the same patients.
 * See src/lib/demo-store/demo-data-provider.tsx.
 *
 * Tenant scoping: the hook is told which clinic it works for. It only returns
 * that clinic's patients, stamps `clinicId` on new ones, and refuses to edit or
 * delete another clinic's record even if handed its ID. This shapes the code
 * the way the real system will work, but it is NOT security: the browser can
 * be tampered with. Real isolation is enforced by the database (Row Level
 * Security on clinic_id) and a server-resolved session.
 *
 * Components use only the values returned here. When the database phase
 * starts, this hook is the one place that changes (state -> Supabase calls).
 */
export function usePatients(clinicId: string) {
  const { allPatients, setAllPatients, allAppointments, setAllAppointments } = useDemoData();

  const patients = useMemo(
    () => allPatients.filter((patient) => patient.clinicId === clinicId),
    [allPatients, clinicId],
  );

  const addPatient = useCallback(
    (input: PatientInput): Patient => {
      const patient: Patient = {
        ...input,
        id: createId(),
        clinicId,
        patientNumber: nextPatientNumber(patients),
        registeredAt: new Date().toISOString(),
      };
      setAllPatients((current) => [patient, ...current]);
      return patient;
    },
    [clinicId, patients, setAllPatients],
  );

  const updatePatient = useCallback(
    (id: string, input: PatientInput) => {
      setAllPatients((current) =>
        current.map((patient) =>
          patient.id === id && patient.clinicId === clinicId ? { ...patient, ...input } : patient,
        ),
      );
    },
    [clinicId, setAllPatients],
  );

  /** How many appointments (of any status) are booked for this patient. */
  const appointmentCountFor = useCallback(
    (patientId: string) =>
      allAppointments.filter(
        (appointment) => appointment.patientId === patientId && appointment.clinicId === clinicId,
      ).length,
    [allAppointments, clinicId],
  );

  /**
   * DEMO BEHAVIOUR: deleting a patient also deletes their appointments, so no
   * appointment is left pointing at a patient who no longer exists. The UI warns
   * about this first. The real system should NOT do this: patient records with
   * history should be archived (soft-deleted) and kept for retention rules, and
   * the database should restrict deletion of a patient who has appointments.
   */
  const deletePatient = useCallback(
    (id: string) => {
      setAllPatients((current) =>
        current.filter((patient) => !(patient.id === id && patient.clinicId === clinicId)),
      );
      setAllAppointments((current) =>
        current.filter((appointment) => !(appointment.patientId === id && appointment.clinicId === clinicId)),
      );
    },
    [clinicId, setAllPatients, setAllAppointments],
  );

  return { patients, addPatient, updatePatient, deletePatient, appointmentCountFor };
}
