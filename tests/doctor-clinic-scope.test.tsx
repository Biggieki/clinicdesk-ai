// Regression: deleting a doctor must only look at THIS clinic's appointments.
// Before the fix, deleteDoctor checked every clinic's appointments by doctorId alone, so a
// record belonging to another clinic could block (and so reveal) a doctor's history here.
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { MOCK_APPOINTMENTS } from "@/features/appointments/mock-data";
import type { Appointment } from "@/features/appointments/types";
import { useManageDoctors } from "@/features/doctors/use-doctors";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

const C = DEMO_CLINIC.id;
const OTHER_CLINIC = "00000000-0000-4000-8000-0000000000aa";
const doctorId = (name: string) => MOCK_DOCTORS.find((d) => d.fullName === name)!.id;
const amina = doctorId("Dr. Amina Yusuf"); // has appointments in this clinic
const ifrah = doctorId("Dr. Ifrah Jama"); // no appointments in this clinic

// An appointment that belongs to ANOTHER clinic but carries the same doctorId.
const foreignAppointment = (doctor: string): Appointment => ({
  ...MOCK_APPOINTMENTS[0],
  id: "00000000-0000-4000-8000-0000000000bb",
  clinicId: OTHER_CLINIC,
  doctorId: doctor,
});

function setup(initialAppointments: readonly Appointment[]) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DemoDataProvider initialAppointments={initialAppointments}>{children}</DemoDataProvider>
  );
  return renderHook(() => useManageDoctors(C), { wrapper });
}

describe("deleteDoctor is clinic-scoped", () => {
  it("S1. sample data: Ifrah has no appointments in this clinic", () => {
    expect(MOCK_APPOINTMENTS.some((a) => a.doctorId === ifrah && a.clinicId === C)).toBe(false);
  });

  it("S2. another clinic's appointment does NOT block deleting a doctor here", () => {
    const foreign = foreignAppointment(ifrah);
    const { result } = setup([...MOCK_APPOINTMENTS, foreign]);
    expect(result.current.appointmentSummaryFor(ifrah).total).toBe(0);
    act(() => { expect(result.current.deleteDoctor(ifrah).ok).toBe(true); });
    expect(result.current.doctors.some((d) => d.id === ifrah)).toBe(false);
  });

  it("S3. this clinic's own appointments still protect the doctor", () => {
    const { result } = setup([...MOCK_APPOINTMENTS, foreignAppointment(amina)]);
    act(() => {
      const r = result.current.deleteDoctor(amina);
      expect(!r.ok && r.error.code).toBe("doctor.hasAppointments");
    });
    expect(result.current.doctors.some((d) => d.id === amina)).toBe(true);
  });
});
