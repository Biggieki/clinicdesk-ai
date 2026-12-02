// Phase 1 regression tests for patient records:
//   * archiving replaces deleting, and keeps appointment history;
//   * Patient IDs are never reused, with a separate sequence per clinic;
//   * updatePatient returns a result, including for a missing record;
//   * inactive and archived patients can't be booked for NEW appointments.
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider, useDemoData } from "@/lib/demo-store/demo-data-provider";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import { useAppointments } from "@/features/appointments/use-appointments";
import { AppointmentsManager } from "@/features/appointments/components/appointments-manager";
import { parseAppointmentForm } from "@/features/appointments/validation";
import { getAppointmentErrorMessage } from "@/features/appointments/validation-messages";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { usePatients } from "@/features/patients/use-patients";
import type { Patient, PatientInput } from "@/features/patients/types";
import { nextPatientNumber } from "@/features/patients/utils";
import { getPatientErrorMessage } from "@/features/patients/validation-messages";
import { A, B, BOTH_CLINICS, patientB } from "./fixtures/second-clinic";

const layla = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Layla Ismail")!.id;
const byName = (name: string) => MOCK_PATIENTS.find((p) => p.fullName === name)!;
const omar = byName("Omar Yusuf").id; // active, no sample appointments
const hodan = byName("Hodan Warsame"); // CD-1010, the highest sample number
const ismail = byName("Ismail Duale").id; // inactive, has one past sample visit
const yasmin = byName("Yasmin Farah").id; // inactive
const T10 = "2030-03-12T07:00:00.000Z"; // Tue 10:00 at the clinic
const T11 = "2030-03-12T08:00:00.000Z";

const NEW_PATIENT: PatientInput = {
  fullName: "New Person", phone: "+000 555 0198", gender: "male", dateOfBirth: "1985-06-01", email: "", status: "active",
};
const book = (patientId: string, startsAt = T10) => ({ patientId, doctorId: layla, startsAt, durationMinutes: 30, reason: "" });

function setup(providerProps: Partial<Parameters<typeof DemoDataProvider>[0]> = {}) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DemoDataProvider {...providerProps}>{children}</DemoDataProvider>
  );
  return renderHook(
    () => ({ p: usePatients(A), a: useAppointments(A), pb: usePatients(B), store: useDemoData() }),
    { wrapper },
  );
}

describe("archiving replaces deleting", () => {
  it("P1. archive keeps the record, its Patient ID and every appointment; it only adds archivedAt", () => {
    const { result } = setup();
    const appointmentsBefore = JSON.stringify(result.current.a.appointments);
    act(() => { expect(result.current.p.archivePatient(hodan.id).ok).toBe(true); });
    const archived = result.current.p.patients.find((p) => p.id === hodan.id)!;
    expect(archived.patientNumber).toBe("CD-1010");
    expect(archived.archivedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect({ ...archived, archivedAt: undefined }).toEqual({ ...hodan, archivedAt: undefined });
    expect(JSON.stringify(result.current.a.appointments)).toBe(appointmentsBefore);
  });

  it("P2. the hook no longer offers a permanent delete", () => {
    const { result } = setup();
    expect("deletePatient" in result.current.p).toBe(false);
  });

  it("P3. archiving twice keeps the first archive date; restore removes it and keeps the status", () => {
    const { result } = setup();
    act(() => { result.current.p.archivePatient(hodan.id); });
    const first = result.current.p.patients.find((p) => p.id === hodan.id)!.archivedAt;
    act(() => { result.current.p.archivePatient(hodan.id); });
    expect(result.current.p.patients.find((p) => p.id === hodan.id)!.archivedAt).toBe(first);
    act(() => { expect(result.current.p.restorePatient(hodan.id).ok).toBe(true); });
    const restored = result.current.p.patients.find((p) => p.id === hodan.id)!;
    expect(restored.archivedAt).toBeUndefined();
    expect(restored.status).toBe("active");
  });

  it("P4. archive / restore of an unknown ID return notFound", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.p.archivePatient("no-such-id");
      expect(!r.ok && r.error.code).toBe("patient.notFound");
      expect(result.current.p.restorePatient("no-such-id").ok).toBe(false);
    });
  });
});

describe("Patient IDs are never reused", () => {
  it("N1. archiving the highest number does not free it: the next patient gets CD-1011", () => {
    const { result } = setup();
    act(() => { result.current.p.archivePatient(hodan.id); });
    let created!: Patient;
    act(() => { created = result.current.p.addPatient(NEW_PATIENT).patient; });
    expect(created.patientNumber).toBe("CD-1011");
  });

  it("N2. even if a record disappears from the store, its number is not handed out again", () => {
    // Before Phase 1 the next number was "highest existing + 1", so removing CD-1010
    // made the next patient CD-1010 again. Simulate a removal directly in the store.
    const { result } = setup();
    let first!: Patient;
    act(() => { first = result.current.p.addPatient(NEW_PATIENT).patient; });
    expect(first.patientNumber).toBe("CD-1011");
    act(() => { result.current.store.setAllPatients((all) => all.filter((p) => p.id !== first.id && p.id !== hodan.id)); });
    let second!: Patient;
    act(() => { second = result.current.p.addPatient(NEW_PATIENT).patient; });
    expect(second.patientNumber).toBe("CD-1012");
  });

  it("N3. two registrations in the same moment get different numbers", () => {
    const { result } = setup();
    const numbers: string[] = [];
    act(() => {
      numbers.push(result.current.p.addPatient(NEW_PATIENT).patient.patientNumber);
      numbers.push(result.current.p.addPatient(NEW_PATIENT).patient.patientNumber);
    });
    expect(numbers).toEqual(["CD-1011", "CD-1012"]);
    expect(new Set(result.current.p.patients.map((p) => p.patientNumber)).size).toBe(result.current.p.patients.length);
  });

  it("N4. each clinic has its own sequence: Clinic B continues from its own CD-1001", () => {
    const { result } = setup(BOTH_CLINICS);
    let a!: Patient, b!: Patient;
    act(() => {
      a = result.current.p.addPatient(NEW_PATIENT).patient;
      b = result.current.pb.addPatient(NEW_PATIENT).patient;
    });
    expect(patientB.patientNumber).toBe("CD-1001");
    expect([a.patientNumber, a.clinicId]).toEqual(["CD-1011", A]);
    expect([b.patientNumber, b.clinicId]).toEqual(["CD-1002", B]);
  });

  it("N5. a clinic with no patients starts at CD-1001; nextPatientNumber respects lastIssued", () => {
    const { result } = setup({ initialPatients: [] });
    act(() => { expect(result.current.p.addPatient(NEW_PATIENT).patient.patientNumber).toBe("CD-1001"); });
    expect(nextPatientNumber([], 1050)).toBe("CD-1051");
    expect(nextPatientNumber([hodan], 1005)).toBe("CD-1011");
  });
});

describe("updatePatient returns a result", () => {
  it("U1. success returns the updated record and keeps the system fields", () => {
    const { result } = setup();
    let r!: ReturnType<typeof result.current.p.updatePatient>;
    act(() => { r = result.current.p.updatePatient(hodan.id, { ...NEW_PATIENT, fullName: "Hodan W. Ali" }); });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.patient.fullName).toBe("Hodan W. Ali");
      expect([r.patient.id, r.patient.patientNumber, r.patient.registeredAt, r.patient.clinicId])
        .toEqual([hodan.id, "CD-1010", hodan.registeredAt, A]);
    }
    expect(result.current.p.patients.find((p) => p.id === hodan.id)?.fullName).toBe("Hodan W. Ali");
  });

  it("U3. an archived record can't be edited until it is restored", () => {
    const { result } = setup();
    act(() => { result.current.p.archivePatient(hodan.id); });
    act(() => {
      const r = result.current.p.updatePatient(hodan.id, { ...NEW_PATIENT, status: "inactive" });
      expect(!r.ok && r.error.code).toBe("patient.archived");
      if (!r.ok) expect(getPatientErrorMessage(r.error)).toMatch(/Restore the patient first/);
    });
    expect(result.current.p.patients.find((p) => p.id === hodan.id)?.status).toBe("active");
    act(() => { result.current.p.restorePatient(hodan.id); });
    act(() => { expect(result.current.p.updatePatient(hodan.id, { ...NEW_PATIENT, status: "inactive" }).ok).toBe(true); });
  });

  it("U4. two writes to the same patient in one go both stick (edit, then archive)", () => {
    const { result } = setup();
    act(() => {
      result.current.p.archivePatient(hodan.id);
      result.current.p.updatePatient(omar, { ...NEW_PATIENT, fullName: "Omar Y." });
      result.current.p.archivePatient(omar);
    });
    expect(result.current.p.patients.find((p) => p.id === omar)).toMatchObject({ fullName: "Omar Y." });
    expect(result.current.p.patients.find((p) => p.id === omar)?.archivedAt).toBeDefined();
    expect(result.current.p.patients.find((p) => p.id === hodan.id)?.archivedAt).toBeDefined();
  });

  it("U2. a missing record returns notFound, changes nothing, and has a plain message", () => {
    const { result } = setup();
    const before = JSON.stringify(result.current.p.patients);
    act(() => {
      const r = result.current.p.updatePatient("no-such-id", NEW_PATIENT);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.error.code).toBe("patient.notFound");
        expect(getPatientErrorMessage(r.error)).toBe("This patient record no longer exists. Nothing was changed.");
      }
    });
    expect(JSON.stringify(result.current.p.patients)).toBe(before);
  });
});

describe("inactive and archived patients can't get NEW appointments", () => {
  it("B1. data layer: booking an inactive patient is refused with patientId.inactive", () => {
    const { result } = setup();
    act(() => {
      for (const id of [ismail, yasmin]) {
        const r = result.current.a.addAppointment(book(id));
        expect(!r.ok && r.error.code).toBe("patientId.inactive");
      }
    });
  });

  it("B2. data layer: booking an archived patient is refused with patientId.archived (even if Active)", () => {
    const { result } = setup();
    act(() => { result.current.p.archivePatient(omar); });
    act(() => {
      const r = result.current.a.addAppointment(book(omar));
      expect(!r.ok && r.error.code).toBe("patientId.archived");
    });
    act(() => { result.current.p.restorePatient(omar); });
    act(() => { expect(result.current.a.addAppointment(book(omar)).ok).toBe(true); });
  });

  it("B3. existing appointments are kept and can still be worked with after archiving / deactivating", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.p.archivePatient(omar); });
    act(() => {
      expect(result.current.a.updateAppointment(id, { ...book(omar, T11), reason: "moved" }).ok).toBe(true); // reschedule
      expect(result.current.a.changeStatus(id, "confirmed").ok).toBe(true);
      expect(result.current.a.changeStatus(id, "completed").ok).toBe(true);
    });
    expect(result.current.a.appointments.find((x) => x.id === id)?.status).toBe("completed");
    // Ismail's past sample visit is still listed with its status.
    expect(result.current.a.appointments.filter((x) => x.patientId === ismail).map((x) => x.status)).toEqual(["completed"]);
  });

  it("B4. un-cancelling an inactive patient's appointment, or moving a booking TO them, is refused", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.a.changeStatus(id, "cancelled"); });
    act(() => { result.current.p.updatePatient(omar, { ...byName("Omar Yusuf"), status: "inactive" }); });
    act(() => {
      const r = result.current.a.changeStatus(id, "scheduled");
      expect(!r.ok && r.error.code).toBe("patientId.inactive");
    });
    let other = "";
    act(() => { const r = result.current.a.addAppointment(book(hodan.id, T11)); if (r.ok) other = r.appointment.id; });
    act(() => {
      const r = result.current.a.updateAppointment(other, book(ismail, T11));
      expect(!r.ok && r.error.code).toBe("patientId.inactive");
    });
  });

  it("B5. form validation reports the same codes, and the messages are clear", () => {
    const patients = MOCK_PATIENTS;
    const ctx = {
      timeZone: DEMO_CLINIC.settings.timeZone, now: new Date("2030-01-01T00:00:00Z"),
      patientIds: new Set(patients.map((p) => p.id)), doctorIds: new Set([layla]),
      appointments: [], status: "scheduled" as const, patients,
    };
    const form = (patientId: string) => ({ patientId, doctorId: layla, date: "2030-03-12", time: "10:00", durationMinutes: "30", reason: "" });
    const inactive = parseAppointmentForm(form(ismail), ctx);
    expect(!inactive.success && inactive.errors.patientId?.code).toBe("patientId.inactive");
    const archived = parseAppointmentForm(form(omar), { ...ctx, patients: patients.map((p) => (p.id === omar ? { ...p, archivedAt: "2026-12-01T00:00:00.000Z" } : p)) });
    expect(!archived.success && archived.errors.patientId?.code).toBe("patientId.archived");
    expect(parseAppointmentForm(form(omar), ctx).success).toBe(true);
    // Editing an inactive patient's existing booking is not blocked.
    expect(parseAppointmentForm(form(ismail), { ...ctx, editingId: "x", originalPatientId: ismail, originalStartsAt: "2030-03-12T08:00:00.000Z" }).success).toBe(true);
    expect(getAppointmentErrorMessage({ code: "patientId.inactive" }, DEMO_CLINIC.settings)).toMatch(/Inactive and can't be booked for new appointments/);
    expect(getAppointmentErrorMessage({ code: "patientId.archived" }, DEMO_CLINIC.settings)).toMatch(/archived and can't be booked for new appointments/);
  });

  it("B6. on screen: inactive patients are listed but disabled; forcing one shows the message under Patient", async () => {
    const user = userEvent.setup();
    render(<DemoDataProvider><AppointmentsManager clinic={DEMO_CLINIC} /></DemoDataProvider>);
    await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
    const form = screen.getByRole("region", { name: "New appointment" });
    const select = within(form).getByLabelText(/^Patient/) as HTMLSelectElement;
    const ismailOption = Array.from(select.options).find((o) => o.text.includes("Ismail Duale"))!;
    expect(ismailOption.text).toBe("Ismail Duale (CD-1005) (inactive)");
    expect(ismailOption.disabled).toBe(true);
    expect(Array.from(select.options).find((o) => o.text.includes("Omar Yusuf"))!.disabled).toBe(false);

    // A disabled option can't normally be picked; force it, as a tampered page could.
    fireEvent.change(select, { target: { value: ismailOption.value } });
    const doctor = within(form).getByLabelText(/^Doctor/) as HTMLSelectElement;
    fireEvent.change(doctor, { target: { value: layla } });
    fireEvent.change(within(form).getByLabelText(/^Date/), { target: { value: "2030-03-12" } });
    fireEvent.change(within(form).getByLabelText(/^Time/), { target: { value: "10:00" } });
    await user.click(within(form).getByRole("button", { name: "Book appointment" }));
    expect(within(form).getByLabelText(/^Patient/)).toHaveAccessibleDescription(expect.stringMatching(/Inactive and can't be booked/));
    expect(screen.getByText("28 appointments")).toBeInTheDocument(); // nothing was saved
  });
});
