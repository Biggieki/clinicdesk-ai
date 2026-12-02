// Records owned by a SECOND clinic (Clinic B, America/Toronto), used to prove that one clinic
// can never read, edit, archive or delete another clinic's data. Clinic A is the demo clinic
// (Africa/Mogadishu) with all the usual sample data.
import type { Appointment } from "@/features/appointments/types";
import { MOCK_APPOINTMENTS } from "@/features/appointments/mock-data";
import type { Doctor } from "@/features/doctors/types";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import type { Patient } from "@/features/patients/types";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import type { StaffMember } from "@/features/staff/types";
import { MOCK_STAFF } from "@/features/staff/mock-data";
import { DEMO_CLINIC, SECOND_DEMO_CLINIC } from "@/lib/tenant/current-clinic";

export const A = DEMO_CLINIC.id;
export const B = SECOND_DEMO_CLINIC.id;

/** Clinic A's Dr. Layla Ismail (works Sat-Thu 08:00-16:00 Mogadishu time). */
export const laylaA = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Layla Ismail")!.id;
/** Clinic A's Omar Yusuf: active, no sample appointments. */
export const omarA = MOCK_PATIENTS.find((p) => p.fullName === "Omar Yusuf")!.id;
export const staffA = MOCK_STAFF[0];

export const doctorB: Doctor = {
  id: "b0000000-0000-4000-8000-00000000d001", clinicId: B, fullName: "Dr. Clara Martin", specialty: "General Practice",
  email: "clara.martin@example.com", phone: "+000 555 0901", licenseNumber: "ON-55120",
  qualifications: "MD", yearsOfExperience: 7,
  workingDays: ["mon", "tue", "wed", "thu", "fri"], workingHours: { start: "09:00", end: "17:00" },
  availability: "available", status: "active",
};

/** Same Patient ID as Clinic A's first patient: each clinic has its own number sequence. */
export const patientB: Patient = {
  id: "b0000000-0000-4000-8000-00000000a0f1", clinicId: B, patientNumber: "CD-1001",
  fullName: "Leah Tremblay", phone: "+000 555 0911", gender: "female", dateOfBirth: "1990-04-02",
  email: "", status: "active", registeredAt: "2026-11-01T15:00:00.000Z",
};

/** Tuesday 12 March 2030, 10:00 in Toronto (UTC-4 that day) = 14:00 UTC. */
export const B_10AM = "2030-03-12T14:00:00.000Z";

export const appointmentB: Appointment = {
  id: "b0000000-0000-4000-8000-00000000a001", clinicId: B, patientId: patientB.id, doctorId: doctorB.id,
  startsAt: B_10AM, durationMinutes: 30, status: "scheduled", reason: "Clinic B visit", createdAt: "2030-03-01T12:00:00.000Z",
};

/**
 * A Clinic B record that (wrongly, or by tampering) carries Clinic A's doctor ID. It must
 * never block or show up in Clinic A's schedule. Tue 12 March 2030 10:00 Mogadishu = 07:00 UTC.
 */
export const A_10AM = "2030-03-12T07:00:00.000Z";
export const foreignAppointmentWithLayla: Appointment = {
  ...appointmentB, id: "b0000000-0000-4000-8000-00000000a002", doctorId: laylaA, startsAt: A_10AM,
};

export const staffB: StaffMember = {
  id: "b0000000-0000-4000-8000-00000000b001", clinicId: B, fullName: "Noah Roy", jobTitle: "Receptionist",
  department: "Front Desk", email: "noah.roy@example.com", phone: "+000 555 0921",
  employmentType: "full_time", employmentStatus: "active", startDate: "2025-05-01",
};

/** Everything the provider needs: Clinic A's sample data plus Clinic B's records. */
export const BOTH_CLINICS = {
  initialPatients: [...MOCK_PATIENTS, patientB],
  initialAppointments: [...MOCK_APPOINTMENTS, appointmentB, foreignAppointmentWithLayla],
  initialDoctors: [...MOCK_DOCTORS, doctorB],
  initialStaff: [...MOCK_STAFF, staffB],
};
