import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import type { Appointment, AppointmentStatus } from "./types";

/**
 * FICTIONAL demonstration appointments. None of these visits happened.
 *
 * Each one points at a sample patient and a sample doctor by ID. Times are
 * stored as UTC instants; the comment on each row shows the wall-clock time at
 * the demo clinic (Africa/Mogadishu, UTC+3) that it was created from.
 * No two active appointments for the same doctor overlap. IDs are fixed.
 *
 * The dates are fixed (late Nov - early Dec 2026), so as real time passes the
 * sample appointments become "past". Statuses are stored, not derived from the
 * clock, so nothing breaks; the sample data just stops being "upcoming".
 */
const clinicId = DEMO_CLINIC.id;

function patientId(patientNumber: string): string {
  const patient = MOCK_PATIENTS.find((p) => p.patientNumber === patientNumber);
  if (!patient) throw new Error(`Sample data error: no patient ${patientNumber}`);
  return patient.id;
}

function doctorId(fullName: string): string {
  const doctor = MOCK_DOCTORS.find((d) => d.fullName === fullName);
  if (!doctor) throw new Error(`Sample data error: no doctor ${fullName}`);
  return doctor.id;
}

function appointment(
  id: string, patient: string, doctor: string, startsAt: string, durationMinutes: number,
  status: AppointmentStatus, reason: string, createdAt: string,
): Appointment {
  return {
    id, clinicId, patientId: patientId(patient), doctorId: doctorId(doctor),
    startsAt, durationMinutes, status, reason, createdAt,
  };
}

export const MOCK_APPOINTMENTS: Appointment[] = [
  // 2026-11-23 09:00 at the clinic
  appointment("91687ff9-795c-55c2-8765-e25d52a93999", "CD-1001", "Dr. Layla Ismail", "2026-11-23T06:00:00.000Z", 30, "completed", "Blood pressure review", "2026-11-18T05:00:00.000Z"),
  // 2026-11-23 10:00 at the clinic
  appointment("d24fead7-3309-54b0-b6d4-e88f8e683160", "CD-1004", "Dr. Amina Yusuf", "2026-11-23T07:00:00.000Z", 30, "completed", "Cardiology follow-up", "2026-11-16T05:00:00.000Z"),
  // 2026-11-24 09:30 at the clinic
  appointment("d5e87064-07ec-5515-b4ec-ef21eb3b5314", "CD-1006", "Dr. Amina Yusuf", "2026-11-24T06:30:00.000Z", 45, "no_show", "Chest discomfort check", "2026-11-19T05:00:00.000Z"),
  // 2026-11-24 11:00 at the clinic
  appointment("8833ffb6-bb21-5e62-b9ae-3125ea404513", "CD-1003", "Dr. Mohamed Abdillahi", "2026-11-24T08:00:00.000Z", 30, "completed", "Routine vaccination", "2026-11-17T05:00:00.000Z"),
  // 2026-11-26 09:00 at the clinic
  appointment("870924e5-9d52-5edd-bf74-d2c790de778e", "CD-1010", "Dr. Layla Ismail", "2026-11-26T06:00:00.000Z", 30, "confirmed", "Annual check-up", "2026-11-20T05:00:00.000Z"),
  // 2026-11-26 09:30 at the clinic
  appointment("4b0e051e-b77a-5b6c-9f9b-f4f42d974309", "CD-1009", "Dr. Hassan Warsame", "2026-11-26T06:30:00.000Z", 30, "scheduled", "Skin rash", "2026-11-21T05:00:00.000Z"),
  // 2026-11-26 10:00 at the clinic
  appointment("0f0191c9-009b-5c78-9234-c1455a5e15a2", "CD-1007", "Dr. Zeynep Kaya", "2026-11-26T07:00:00.000Z", 30, "confirmed", "Dental cleaning", "2026-11-20T05:00:00.000Z"),
  // 2026-11-27 14:00 at the clinic
  appointment("f6deae09-45d9-5ea0-8f7c-67e0c9e776d8", "CD-1004", "Dr. Amina Yusuf", "2026-11-27T11:00:00.000Z", 60, "scheduled", "ECG and consultation", "2026-11-22T05:00:00.000Z"),
  // 2026-11-30 10:00 at the clinic
  appointment("c90ce596-763f-54dd-81c7-6af86ed3cb8a", "CD-1003", "Dr. Mohamed Abdillahi", "2026-11-30T07:00:00.000Z", 30, "scheduled", "Growth check", "2026-11-22T05:00:00.000Z"),
  // 2026-11-30 10:15 at the clinic
  appointment("469d7ff1-0f2f-5069-8d61-e077fab605ba", "CD-1001", "Dr. Layla Ismail", "2026-11-30T07:15:00.000Z", 30, "cancelled", "Medication review", "2026-11-21T05:00:00.000Z"),
  // 2026-12-01 11:30 at the clinic
  appointment("deb057e1-9565-5656-98cc-970ca8b689f9", "CD-1006", "Dr. Amina Yusuf", "2026-12-01T08:30:00.000Z", 30, "confirmed", "Stress test follow-up", "2026-11-23T05:00:00.000Z"),
  // 2026-12-02 09:00 at the clinic
  appointment("2ce0130b-6ab7-51a9-a516-9ae0c3efc5a5", "CD-1010", "Dr. Hassan Warsame", "2026-12-02T06:00:00.000Z", 30, "scheduled", "Mole check", "2026-11-23T05:00:00.000Z"),
  // 2026-12-03 15:00 at the clinic
  appointment("5274a3f9-5899-58f2-a90c-e663ac06707d", "CD-1009", "Dr. Layla Ismail", "2026-12-03T12:00:00.000Z", 45, "scheduled", "Flu symptoms", "2026-11-24T05:00:00.000Z"),
];
