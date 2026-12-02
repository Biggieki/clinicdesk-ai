import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { addDays, zonedTimeToUtc } from "@/lib/datetime";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import type { Appointment, AppointmentStatus } from "./types";

/**
 * FICTIONAL demonstration appointments. None of these visits happened.
 *
 * Each one points at a sample patient and a sample doctor by ID. No two active
 * appointments for the same doctor overlap, every upcoming one fits its
 * doctor's working days and hours, and only active patients have upcoming
 * visits (tests check all of this). IDs are fixed. Omar Yusuf (CD-1008) has
 * no sample appointments on purpose: tests use him as a "fresh" patient.
 *
 * Dates are written as "days from SAMPLE_DATA_TODAY" plus a wall-clock time at
 * the demo clinic, so the whole set (about two weeks of history, a busy day,
 * and three weeks of upcoming visits) moves together.
 *
 * The anchor is a FIXED date, not the real "today": the page is pre-rendered
 * on the server, and data that changed with the clock would make the server
 * and browser disagree. As real time passes the sample visits drift into the
 * past (nothing breaks: statuses are stored, not derived from the clock).
 * To refresh the demo, move SAMPLE_DATA_TODAY to a recent WEDNESDAY, so every
 * visit still lands on its doctor's working day.
 */
export const SAMPLE_DATA_TODAY = "2026-12-02"; // a Wednesday

const clinicId = DEMO_CLINIC.id;
const timeZone = DEMO_CLINIC.settings.timeZone;

/** UTC instant of `time` at the clinic, `dayOffset` days from SAMPLE_DATA_TODAY. */
export function sampleInstant(dayOffset: number, time: string): string {
  const instant = zonedTimeToUtc(addDays(SAMPLE_DATA_TODAY, dayOffset), time, timeZone);
  if (!instant) throw new Error(`Sample data error: no instant for day ${dayOffset} at ${time}`);
  return instant;
}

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

/** Booked `bookedDaysBefore` days ahead, at 08:00 clinic time. */
function appointment(
  id: string, patient: string, doctor: string, dayOffset: number, time: string, durationMinutes: number,
  status: AppointmentStatus, reason: string, bookedDaysBefore = 6,
): Appointment {
  return {
    id, clinicId, patientId: patientId(patient), doctorId: doctorId(doctor),
    startsAt: sampleInstant(dayOffset, time), durationMinutes, status, reason,
    createdAt: sampleInstant(dayOffset - bookedDaysBefore, "08:00"),
  };
}

export const MOCK_APPOINTMENTS: Appointment[] = [
  // ---- History (before SAMPLE_DATA_TODAY) --------------------------------------------
  appointment("91687ff9-795c-55c2-8765-e25d52a93999", "CD-1001", "Dr. Layla Ismail", -9, "09:00", 30, "completed", "Blood pressure review"),
  appointment("d24fead7-3309-54b0-b6d4-e88f8e683160", "CD-1004", "Dr. Amina Yusuf", -9, "10:00", 30, "completed", "Cardiology follow-up"),
  appointment("d5e87064-07ec-5515-b4ec-ef21eb3b5314", "CD-1006", "Dr. Amina Yusuf", -8, "09:30", 45, "no_show", "Chest discomfort check"),
  appointment("8833ffb6-bb21-5e62-b9ae-3125ea404513", "CD-1003", "Dr. Mohamed Abdillahi", -8, "11:00", 30, "completed", "Routine vaccination"),
  // Yasmin Farah (CD-1002) is now Inactive: her history is kept.
  appointment("1c0b7e52-4a3d-5f6e-8b9a-0d2c4e6f8a01", "CD-1002", "Dr. Hassan Warsame", -7, "10:00", 30, "completed", "Eczema review"),
  appointment("870924e5-9d52-5edd-bf74-d2c790de778e", "CD-1010", "Dr. Layla Ismail", -6, "09:00", 30, "completed", "Annual check-up"),
  appointment("0f0191c9-009b-5c78-9234-c1455a5e15a2", "CD-1007", "Dr. Zeynep Kaya", -6, "10:00", 30, "completed", "Dental cleaning"),
  appointment("f6deae09-45d9-5ea0-8f7c-67e0c9e776d8", "CD-1004", "Dr. Amina Yusuf", -5, "14:00", 60, "completed", "ECG and consultation"),
  appointment("c90ce596-763f-54dd-81c7-6af86ed3cb8a", "CD-1003", "Dr. Mohamed Abdillahi", -2, "10:00", 30, "completed", "Growth check"),
  appointment("469d7ff1-0f2f-5069-8d61-e077fab605ba", "CD-1001", "Dr. Layla Ismail", -2, "10:15", 30, "cancelled", "Medication review"),
  // Ismail Duale (CD-1005) is now Inactive: his history is kept.
  appointment("2d1c8f63-5b4e-5a7f-9cab-1e3d5f7a9b02", "CD-1005", "Dr. Layla Ismail", -1, "09:00", 30, "completed", "Sports injury check"),
  appointment("deb057e1-9565-5656-98cc-970ca8b689f9", "CD-1006", "Dr. Amina Yusuf", -1, "11:30", 30, "completed", "Stress test follow-up"),

  // ---- SAMPLE_DATA_TODAY ---------------------------------------------------------------
  appointment("2ce0130b-6ab7-51a9-a516-9ae0c3efc5a5", "CD-1010", "Dr. Hassan Warsame", 0, "09:00", 30, "completed", "Mole check"),
  appointment("3e2d9a74-6c5f-5b80-adbc-2f4e6a8b0c03", "CD-1003", "Dr. Mohamed Abdillahi", 0, "10:30", 30, "completed", "Ear infection check"),
  appointment("4f3eab85-7d60-5c91-becd-305f7b9c1d04", "CD-1007", "Dr. Amina Yusuf", 0, "13:00", 30, "confirmed", "Heart palpitations"),
  appointment("5a4fbc96-8e71-5da2-8fde-41608cad2e05", "CD-1009", "Dr. Layla Ismail", 0, "15:00", 30, "scheduled", "Headaches"),

  // ---- Upcoming --------------------------------------------------------------------------
  appointment("5274a3f9-5899-58f2-a90c-e663ac06707d", "CD-1009", "Dr. Layla Ismail", 1, "15:00", 45, "scheduled", "Flu symptoms"),
  appointment("6b50cda7-9f82-5eb3-90ef-52719dbe3f06", "CD-1001", "Dr. Zeynep Kaya", 1, "11:00", 30, "confirmed", "Tooth sensitivity"),
  appointment("4b0e051e-b77a-5b6c-9f9b-f4f42d974309", "CD-1009", "Dr. Hassan Warsame", 3, "09:30", 30, "scheduled", "Skin rash"),
  appointment("7c61deb8-a093-5fc4-a1f0-6382aecf4007", "CD-1003", "Dr. Mohamed Abdillahi", 4, "10:00", 30, "scheduled", "Vaccination booster"),
  appointment("8d72efc9-b1a4-50d5-b201-7493bfd05108", "CD-1004", "Dr. Amina Yusuf", 5, "09:00", 30, "confirmed", "Blood test results"),
  appointment("9e83f0da-c2b5-51e6-8312-85a4c0e16209", "CD-1007", "Dr. Zeynep Kaya", 5, "14:00", 45, "scheduled", "Filling"),
  appointment("af9401eb-d3c6-52f7-9423-96b5d1f2730a", "CD-1001", "Dr. Layla Ismail", 6, "10:00", 30, "scheduled", "Medication review (rebooked)"),
  appointment("b0a512fc-e4d7-5308-a534-a7c6e203840b", "CD-1006", "Dr. Amina Yusuf", 7, "11:00", 60, "scheduled", "Cardiology review"),
  appointment("c1b6230d-f5e8-5419-b645-b8d7f314950c", "CD-1010", "Dr. Hassan Warsame", 8, "09:00", 30, "scheduled", "Biopsy results"),
  appointment("d2c7341e-06f9-552a-8756-c9e80425a60d", "CD-1006", "Dr. Layla Ismail", 12, "08:30", 30, "scheduled", "Annual check-up"),
  appointment("e3d8452f-170a-563b-9867-daf91536b70e", "CD-1003", "Dr. Mohamed Abdillahi", 14, "09:30", 30, "scheduled", "Growth check"),
  appointment("f4e95630-281b-574c-a978-eb0a2647c80f", "CD-1007", "Dr. Amina Yusuf", 19, "13:00", 30, "scheduled", "Follow-up after palpitations"),
];
