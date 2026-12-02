// Phase 1: Clinic A must not be able to read, edit, archive or delete Clinic B's patients,
// appointments or staff, even when handed Clinic B's record IDs, and the other way round.
// (Doctor isolation is covered by tests/doctor-clinic-scope.test.tsx and is unchanged.)
// Reminder: this is the demo data layer. Real isolation will be database Row Level Security;
// these tests make sure the hooks already behave the way the database will.
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider, useDemoData } from "@/lib/demo-store/demo-data-provider";
import { useAppointments } from "@/features/appointments/use-appointments";
import { useDoctors, useManageDoctors } from "@/features/doctors/use-doctors";
import { usePatients } from "@/features/patients/use-patients";
import type { PatientInput } from "@/features/patients/types";
import { useStaff } from "@/features/staff/use-staff";
import {
  A, A_10AM, B, BOTH_CLINICS, appointmentB, doctorB, foreignAppointmentWithLayla, laylaA, omarA, patientB, staffA, staffB,
} from "./fixtures/second-clinic";

function setup() {
  const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider {...BOTH_CLINICS}>{children}</DemoDataProvider>;
  return renderHook(
    () => ({
      a: { p: usePatients(A), ap: useAppointments(A), s: useStaff(A), d: useDoctors(A), md: useManageDoctors(A) },
      b: { p: usePatients(B), ap: useAppointments(B), s: useStaff(B), d: useDoctors(B) },
      store: useDemoData(),
    }),
    { wrapper },
  );
}

const editInput = (over: Partial<PatientInput> = {}): PatientInput => ({
  fullName: "Changed Name", phone: "+000 555 0000", gender: "female", dateOfBirth: "1990-01-01",
  email: "", status: "active", ...over,
});
const book = (patientId: string, doctorId: string, startsAt: string) => ({ patientId, doctorId, startsAt, durationMinutes: 30, reason: "" });
const storeCopy = (r: ReturnType<typeof setup>["result"]) =>
  JSON.stringify([r.current.store.allPatients, r.current.store.allAppointments, r.current.store.allStaff]);

describe("patients: Clinic A cannot read, edit or archive Clinic B's records", () => {
  it("ISO-P1. each clinic only sees its own patients", () => {
    const { result } = setup();
    expect(result.current.a.p.patients.some((p) => p.id === patientB.id)).toBe(false);
    expect(result.current.a.p.patients.every((p) => p.clinicId === A)).toBe(true);
    expect(result.current.b.p.patients.map((p) => p.id)).toEqual([patientB.id]);
  });

  it("ISO-P2. updatePatient with Clinic B's ID returns notFound and changes nothing", () => {
    const { result } = setup();
    const before = storeCopy(result);
    act(() => {
      const r = result.current.a.p.updatePatient(patientB.id, editInput());
      expect(!r.ok && r.error.code).toBe("patient.notFound");
    });
    expect(storeCopy(result)).toBe(before);
  });

  it("ISO-P3. archivePatient / restorePatient with Clinic B's ID return notFound and change nothing", () => {
    const { result } = setup();
    const before = storeCopy(result);
    act(() => {
      expect(result.current.a.p.archivePatient(patientB.id).ok).toBe(false);
      expect(result.current.a.p.restorePatient(patientB.id).ok).toBe(false);
    });
    expect(storeCopy(result)).toBe(before);
  });

  it("ISO-P4. Clinic A's appointment counts never include Clinic B's appointments", () => {
    const { result } = setup();
    expect(result.current.a.p.appointmentSummaryFor(patientB.id)).toEqual({ total: 0, upcoming: 0 });
    expect(result.current.b.p.appointmentSummaryFor(patientB.id)).toEqual({ total: 2, upcoming: 2 });
  });

  it("ISO-P5. the reverse holds too: Clinic B cannot edit or archive Clinic A's patient", () => {
    const { result } = setup();
    const before = storeCopy(result);
    act(() => {
      expect(result.current.b.p.updatePatient(omarA, editInput()).ok).toBe(false);
      expect(result.current.b.p.archivePatient(omarA).ok).toBe(false);
    });
    expect(storeCopy(result)).toBe(before);
  });
});

describe("appointments: Clinic A cannot read, book against, edit or cancel Clinic B's records", () => {
  it("ISO-A1. each clinic only sees its own appointments", () => {
    const { result } = setup();
    const aIds = result.current.a.ap.appointments.map((x) => x.id);
    expect(aIds).not.toContain(appointmentB.id);
    expect(aIds).not.toContain(foreignAppointmentWithLayla.id);
    expect(result.current.b.ap.appointments.map((x) => x.id).sort()).toEqual(
      [appointmentB.id, foreignAppointmentWithLayla.id].sort(),
    );
  });

  it("ISO-A2. Clinic A can't book Clinic B's patient or Clinic B's doctor", () => {
    const { result } = setup();
    act(() => {
      const withPatientB = result.current.a.ap.addAppointment(book(patientB.id, laylaA, A_10AM));
      expect(!withPatientB.ok && withPatientB.error.code).toBe("patientId.notFound");
      const withDoctorB = result.current.a.ap.addAppointment(book(omarA, doctorB.id, A_10AM));
      expect(!withDoctorB.ok && withDoctorB.error.code).toBe("doctorId.notFound");
    });
  });

  it("ISO-A3. updateAppointment / changeStatus with Clinic B's ID return notFound and change nothing", () => {
    const { result } = setup();
    const before = storeCopy(result);
    act(() => {
      const edit = result.current.a.ap.updateAppointment(appointmentB.id, book(omarA, laylaA, A_10AM));
      expect(!edit.ok && edit.error.code).toBe("appointment.notFound");
      const cancel = result.current.a.ap.changeStatus(appointmentB.id, "cancelled");
      expect(!cancel.ok && cancel.error.code).toBe("appointment.notFound");
    });
    expect(storeCopy(result)).toBe(before);
  });

  it("ISO-A4. a Clinic B record carrying Clinic A's doctor ID never blocks Clinic A's schedule", () => {
    const { result } = setup();
    act(() => { expect(result.current.a.ap.addAppointment(book(omarA, laylaA, A_10AM)).ok).toBe(true); });
  });

  it("ISO-A5. the reverse holds too: Clinic B cannot touch Clinic A's appointments", () => {
    const { result } = setup();
    const someA = result.current.a.ap.appointments[0];
    const before = storeCopy(result);
    act(() => {
      expect(result.current.b.ap.changeStatus(someA.id, "cancelled").ok).toBe(false);
      expect(result.current.b.ap.updateAppointment(someA.id, book(patientB.id, doctorB.id, A_10AM)).ok).toBe(false);
    });
    expect(storeCopy(result)).toBe(before);
  });
});

describe("staff: Clinic A cannot read, edit or delete Clinic B's staff", () => {
  it("ISO-S1. each clinic only sees its own staff", () => {
    const { result } = setup();
    expect(result.current.a.s.staff.some((m) => m.id === staffB.id)).toBe(false);
    expect(result.current.b.s.staff.map((m) => m.id)).toEqual([staffB.id]);
  });

  it("ISO-S2. update, status change and delete with Clinic B's ID return notFound and change nothing", () => {
    const { result } = setup();
    const before = storeCopy(result);
    const { id: _id, clinicId: _clinic, ...input } = staffB; // eslint-disable-line @typescript-eslint/no-unused-vars
    act(() => {
      expect(result.current.a.s.updateStaff(staffB.id, { ...input, fullName: "Changed" }).ok).toBe(false);
      expect(result.current.a.s.setEmploymentStatus(staffB.id, "inactive").ok).toBe(false);
      expect(result.current.a.s.deleteStaff(staffB.id).ok).toBe(false);
    });
    expect(storeCopy(result)).toBe(before);
  });

  it("ISO-S3. the same email may exist in both clinics (uniqueness is per clinic)", () => {
    const { result } = setup();
    const { id: _id, clinicId: _clinic, ...input } = staffA; // eslint-disable-line @typescript-eslint/no-unused-vars
    act(() => { expect(result.current.b.s.addStaff(input).ok).toBe(true); });
  });

  it("ISO-S4. the reverse holds too: Clinic B cannot delete Clinic A's staff", () => {
    const { result } = setup();
    act(() => { expect(result.current.b.s.deleteStaff(staffA.id).ok).toBe(false); });
    expect(result.current.a.s.staff.some((m) => m.id === staffA.id)).toBe(true);
  });
});

describe("doctor isolation still holds alongside the new records", () => {
  it("ISO-D1. Clinic A can't see, edit or delete Clinic B's doctor", () => {
    const { result } = setup();
    expect(result.current.a.d.some((d) => d.id === doctorB.id)).toBe(false);
    act(() => {
      expect(result.current.a.md.setDoctorStatus(doctorB.id, "inactive").ok).toBe(false);
      expect(result.current.a.md.deleteDoctor(doctorB.id).ok).toBe(false);
    });
    expect(result.current.b.d.find((d) => d.id === doctorB.id)?.status).toBe("active");
  });
});
