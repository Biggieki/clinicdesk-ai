// 13 integration tests: patients + appointments sharing ONE DemoDataProvider,
// calling the data hooks directly (this bypasses the form, so the data layer's own rules are tested).
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { useAppointments } from "@/features/appointments/use-appointments";
import { usePatients } from "@/features/patients/use-patients";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { MOCK_APPOINTMENTS } from "@/features/appointments/mock-data";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

const C = DEMO_CLINIC.id;
const layla = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Layla Ismail")!.id;
const amina = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Amina Yusuf")!.id;
const omar = MOCK_PATIENTS.find((p) => p.fullName === "Omar Yusuf")!.id;
const sahra = MOCK_PATIENTS.find((p) => p.fullName === "Sahra Osman")!.id;
const T10 = "2030-03-12T07:00:00.000Z"; // 10:00 at the clinic
const T1015 = "2030-03-12T07:15:00.000Z";
const T1030 = "2030-03-12T07:30:00.000Z";

function setup() {
  const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider>{children}</DemoDataProvider>;
  return renderHook(() => ({ a: useAppointments(C), p: usePatients(C) }), { wrapper });
}
const book = (patientId: string, doctorId: string, startsAt: string) => ({ patientId, doctorId, startsAt, durationMinutes: 30, reason: "" });

describe("patients ↔ appointments integration", () => {
  it("1. starts with the 28 sample appointments, soonest first", () => {
    const { result } = setup();
    expect(result.current.a.appointments).toHaveLength(28);
    const times = result.current.a.appointments.map((x) => Date.parse(x.startsAt));
    expect([...times].sort((x, y) => x - y)).toEqual(times);
  });
  it("2. creates an appointment as Scheduled", () => {
    const { result } = setup();
    let r!: ReturnType<typeof result.current.a.addAppointment>;
    act(() => { r = result.current.a.addAppointment(book(omar, layla, T10)); });
    expect(r.ok).toBe(true);
    expect(result.current.a.appointments).toHaveLength(29);
    expect(result.current.a.appointments.find((x) => x.startsAt === T10)?.status).toBe("scheduled");
  });
  it("3. data layer refuses an overlapping booking for the same doctor (form bypassed)", () => {
    const { result } = setup();
    act(() => { result.current.a.addAppointment(book(omar, layla, T10)); });
    let r!: ReturnType<typeof result.current.a.addAppointment>;
    act(() => { r = result.current.a.addAppointment(book(sahra, layla, T1015)); });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("slot.conflict");
    expect(result.current.a.appointments).toHaveLength(29);
  });
  it("4. allows back-to-back for the same doctor and the same time for another doctor", () => {
    const { result } = setup();
    act(() => { result.current.a.addAppointment(book(omar, layla, T10)); });
    act(() => { expect(result.current.a.addAppointment(book(sahra, layla, T1030)).ok).toBe(true); });
    act(() => { expect(result.current.a.addAppointment(book(sahra, amina, T1015)).ok).toBe(true); });
    expect(result.current.a.appointments).toHaveLength(31);
  });
  it("5. edits an appointment, and it does not conflict with itself", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { expect(result.current.a.updateAppointment(id, { ...book(omar, layla, T1015), reason: "moved" }).ok).toBe(true); });
    const edited = result.current.a.appointments.find((x) => x.id === id)!;
    expect(edited.startsAt).toBe(T1015);
    expect(edited.reason).toBe("moved");
  });
  it("6. refuses an edit that moves into another booking's slot", () => {
    const { result } = setup();
    let second = "";
    act(() => { result.current.a.addAppointment(book(omar, layla, T10)); });
    act(() => { const r = result.current.a.addAppointment(book(sahra, layla, T1030)); if (r.ok) second = r.appointment.id; });
    act(() => {
      const r = result.current.a.updateAppointment(second, book(sahra, layla, T1015));
      expect(!r.ok && r.error.code).toBe("slot.conflict");
    });
  });
  it("7. changes status (scheduled → confirmed → completed)", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.a.changeStatus(id, "confirmed"); });
    expect(result.current.a.appointments.find((x) => x.id === id)?.status).toBe("confirmed");
    act(() => { result.current.a.changeStatus(id, "completed"); });
    expect(result.current.a.appointments.find((x) => x.id === id)?.status).toBe("completed");
  });
  it("8. cancelling frees the slot for a new booking", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { expect(result.current.a.changeStatus(id, "cancelled").ok).toBe(true); });
    act(() => { expect(result.current.a.addAppointment(book(sahra, layla, T1015)).ok).toBe(true); });
    expect(result.current.a.appointments.find((x) => x.id === id)?.status).toBe("cancelled"); // kept, not deleted
  });
  it("9. un-cancelling into a slot that was re-booked is refused", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.a.changeStatus(id, "cancelled"); });
    act(() => { result.current.a.addAppointment(book(sahra, layla, T1015)); });
    act(() => {
      const r = result.current.a.changeStatus(id, "scheduled");
      expect(!r.ok && r.error.code).toBe("slot.conflict");
    });
    expect(result.current.a.appointments.find((x) => x.id === id)?.status).toBe("cancelled");
  });
  it("10. a patient registered via usePatients can be booked immediately", () => {
    const { result } = setup();
    let newId = "";
    act(() => {
      // A complete PatientInput, as the form always sends. (It used to leave out `status`; that
      // worked only while inactive patients could be booked.)
      newId = result.current.p.addPatient({
        fullName: "Test Person", phone: "+000 555 0199", gender: "female", dateOfBirth: "1990-01-01", email: "", status: "active",
      }).patient.id;
    });
    act(() => { expect(result.current.a.addAppointment(book(newId, layla, T10)).ok).toBe(true); });
  });
  it("11. booking a patient that does not exist is refused", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.a.addAppointment(book("no-such-patient", layla, T10));
      expect(!r.ok && r.error.code).toBe("patientId.notFound");
    });
  });
  // Phase 1: patients are archived, never deleted. (Before, this test checked that deleting
  // Sahra also deleted her appointments; that behaviour was removed on purpose.)
  it("12. archiving a patient keeps them and ALL their appointments (Sahra: 3), so nothing is orphaned", () => {
    const { result } = setup();
    expect(result.current.p.appointmentCountFor(sahra)).toBe(3);
    const before = JSON.stringify(result.current.a.appointments);
    act(() => { expect(result.current.p.archivePatient(sahra).ok).toBe(true); });
    expect(JSON.stringify(result.current.a.appointments)).toBe(before);
    expect(result.current.p.patients.find((p) => p.id === sahra)?.archivedAt).toBeDefined();
    const patientIds = new Set(result.current.p.patients.map((p) => p.id));
    expect(result.current.a.appointments.every((x) => patientIds.has(x.patientId))).toBe(true);
  });
  it("13. sample data has no overlapping active appointments for any doctor", () => {
    const active = MOCK_APPOINTMENTS.filter((x) => ["scheduled", "confirmed", "completed"].includes(x.status));
    for (const x of active) for (const y of active) {
      if (x.id === y.id || x.doctorId !== y.doctorId) continue;
      const xs = Date.parse(x.startsAt), ys = Date.parse(y.startsAt);
      expect(xs < ys + y.durationMinutes * 60000 && ys < xs + x.durationMinutes * 60000).toBe(false);
    }
  });
});
