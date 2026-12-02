// Milestone 4 integration: doctors, staff, patients and appointments sharing ONE DemoDataProvider,
// calling the data hooks directly (the forms are bypassed, so the data layer's own rules are tested).
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { useAppointments } from "@/features/appointments/use-appointments";
import { MOCK_APPOINTMENTS } from "@/features/appointments/mock-data";
import { useDoctors, useManageDoctors } from "@/features/doctors/use-doctors";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import type { DoctorInput } from "@/features/doctors/types";
import { usePatients } from "@/features/patients/use-patients";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { useStaff } from "@/features/staff/use-staff";
import type { StaffInput } from "@/features/staff/types";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

const C = DEMO_CLINIC.id;
const doctorId = (name: string) => MOCK_DOCTORS.find((d) => d.fullName === name)!.id;
const layla = doctorId("Dr. Layla Ismail");
const amina = doctorId("Dr. Amina Yusuf");
const hassan = doctorId("Dr. Hassan Warsame");
const faisal = doctorId("Dr. Faisal Noor"); // on leave
const ifrah = doctorId("Dr. Ifrah Jama"); // inactive
const omar = MOCK_PATIENTS.find((p) => p.fullName === "Omar Yusuf")!.id;
// Second patient for bookings. Must be ACTIVE: inactive patients can no longer be booked (Phase 1),
// which is why this used to be Ismail Duale (inactive) and is now Sahra Osman (active).
const sahra = MOCK_PATIENTS.find((p) => p.fullName === "Sahra Osman")!.id;
const T10 = "2030-03-12T07:00:00.000Z"; // Tuesday 10:00 at the clinic
const T1015 = "2030-03-12T07:15:00.000Z";
const T11 = "2030-03-12T08:00:00.000Z";
const book = (patientId: string, doctor: string, startsAt: string, durationMinutes = 30) =>
  ({ patientId, doctorId: doctor, startsAt, durationMinutes, reason: "" });

const NEW_DOCTOR: DoctorInput = {
  fullName: "Dr. Sahra Ali", specialty: "Neurology", email: "sahra.ali@example.com", phone: "+000 555 0999",
  licenseNumber: "MED-77001", qualifications: "", yearsOfExperience: null,
  workingDays: ["tue", "wed"], workingHours: { start: "09:00", end: "12:00" },
  availability: "available", status: "active",
};

function setup() {
  const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider>{children}</DemoDataProvider>;
  return renderHook(
    () => ({ a: useAppointments(C), d: useManageDoctors(C), list: useDoctors(C), p: usePatients(C), s: useStaff(C) }),
    { wrapper },
  );
}
type R = ReturnType<typeof setup>["result"];
const snapshot = (result: R) => JSON.stringify(result.current.a.appointments);

describe("doctor management (data layer)", () => {
  it("I1. starts with 7 sample doctors (2 not bookable) and the 28 sample appointments", () => {
    const { result } = setup();
    expect(result.current.d.doctors).toHaveLength(7);
    expect(result.current.list).toHaveLength(7);
    expect(result.current.a.appointments).toHaveLength(28);
  });

  it("I2. creates a doctor who can be booked straight away, inside their hours", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.d.addDoctor(NEW_DOCTOR); expect(r.ok).toBe(true); if (r.ok) id = r.doctor.id; });
    expect(result.current.d.doctors.find((d) => d.id === id)?.fullName).toBe("Dr. Sahra Ali");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    act(() => { expect(result.current.a.addAppointment(book(omar, id, T10)).ok).toBe(true); });
    // 11:45-12:15 runs past her 12:00 finish
    act(() => {
      const r = result.current.a.addAppointment(book(sahra, id, "2030-03-12T08:45:00.000Z"));
      expect(!r.ok && r.error.code).toBe("time.outsideWorkingHours");
    });
  });

  it("I3. refuses a duplicate email or licence number", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.d.addDoctor({ ...NEW_DOCTOR, email: "amina.yusuf@example.com" });
      expect(!r.ok && r.error.code).toBe("email.duplicate");
    });
    act(() => {
      const r = result.current.d.addDoctor({ ...NEW_DOCTOR, licenseNumber: "med15507" });
      expect(!r.ok && r.error.code).toBe("licenseNumber.duplicate");
    });
    expect(result.current.d.doctors).toHaveLength(7);
  });

  it("I4. editing a doctor keeps the ID, so existing appointments still point at them", () => {
    const { result } = setup();
    const before = result.current.a.appointments.filter((a) => a.doctorId === amina).map((a) => a.id);
    const original = result.current.d.doctors.find((d) => d.id === amina)!;
    act(() => {
      const r = result.current.d.updateDoctor(amina, { ...original, fullName: "Dr. Amina Yusuf-Ali", phone: "+000 555 0300" });
      expect(r.ok).toBe(true);
    });
    const edited = result.current.d.doctors.find((d) => d.id === amina)!;
    expect(edited.fullName).toBe("Dr. Amina Yusuf-Ali");
    expect(result.current.a.appointments.filter((a) => a.doctorId === amina).map((a) => a.id)).toEqual(before);
  });

  it("I5. deactivating a doctor leaves every appointment untouched (all statuses kept)", () => {
    const { result } = setup();
    const before = snapshot(result);
    act(() => { expect(result.current.d.setDoctorStatus(amina, "inactive").ok).toBe(true); });
    expect(snapshot(result)).toBe(before);
    const summary = result.current.d.appointmentSummaryFor(amina);
    expect(summary.byStatus).toEqual({ scheduled: 2, confirmed: 2, completed: 3, no_show: 1, cancelled: 0 });
  });

  it("I6. an inactive doctor gets no new appointments, through any route", () => {
    const { result } = setup();
    act(() => { result.current.d.setDoctorStatus(layla, "inactive"); });
    act(() => {
      const r = result.current.a.addAppointment(book(omar, layla, T10));
      expect(!r.ok && r.error.code).toBe("doctorId.inactive");
    });
    // moving another doctor's booking onto the inactive doctor
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, amina, T10)); if (r.ok) id = r.appointment.id; });
    act(() => {
      const r = result.current.a.updateAppointment(id, book(omar, layla, T10));
      expect(!r.ok && r.error.code).toBe("doctorId.inactive");
    });
    // the sample inactive doctor too
    act(() => {
      const r = result.current.a.addAppointment(book(omar, ifrah, "2030-03-11T06:00:00.000Z"));
      expect(!r.ok && r.error.code).toBe("doctorId.inactive");
    });
    expect(result.current.a.appointments).toHaveLength(29);
  });

  it("I7. history of an inactive doctor can still be worked with: confirm, complete, no-show, edit reason, reassign", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.d.setDoctorStatus(layla, "inactive"); });
    act(() => { expect(result.current.a.changeStatus(id, "confirmed").ok).toBe(true); });
    act(() => { expect(result.current.a.updateAppointment(id, { ...book(omar, layla, T10), reason: "notes" }).ok).toBe(true); });
    act(() => { expect(result.current.a.changeStatus(id, "completed").ok).toBe(true); });
    expect(result.current.a.appointments.find((a) => a.id === id)).toMatchObject({ status: "completed", reason: "notes", doctorId: layla });

    // An upcoming booking can be reassigned to an active doctor.
    let other = "";
    act(() => { result.current.d.setDoctorStatus(layla, "active"); });
    act(() => { const r = result.current.a.addAppointment(book(sahra, layla, T11)); if (r.ok) other = r.appointment.id; });
    act(() => { result.current.d.setDoctorStatus(layla, "inactive"); });
    act(() => { expect(result.current.a.updateAppointment(other, book(sahra, amina, T11)).ok).toBe(true); });
    expect(result.current.a.appointments.find((a) => a.id === other)?.doctorId).toBe(amina);
  });

  it("I8. un-cancelling a booking of an inactive doctor is refused; cancelled stays cancelled", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.a.changeStatus(id, "cancelled"); });
    act(() => { result.current.d.setDoctorStatus(layla, "inactive"); });
    act(() => {
      const r = result.current.a.changeStatus(id, "scheduled");
      expect(!r.ok && r.error.code).toBe("doctorId.inactive");
    });
    expect(result.current.a.appointments.find((a) => a.id === id)?.status).toBe("cancelled");
  });

  it("I9. on leave pauses new bookings; back to available allows them again", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.a.addAppointment(book(omar, faisal, T10));
      expect(!r.ok && r.error.code).toBe("doctorId.onLeave");
    });
    const f = result.current.d.doctors.find((d) => d.id === faisal)!;
    act(() => { result.current.d.updateDoctor(faisal, { ...f, availability: "available" }); });
    act(() => { expect(result.current.a.addAppointment(book(omar, faisal, T10)).ok).toBe(true); });
  });

  it("I10. working days are enforced (Hassan does not work Tuesdays)", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.a.addAppointment(book(omar, hassan, T10));
      expect(!r.ok && r.error.code).toBe("date.notWorkingDay");
    });
  });

  it("I11. a doctor with appointments can't be deleted; one without can", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.d.deleteDoctor(amina);
      expect(!r.ok && r.error.code).toBe("doctor.hasAppointments");
    });
    expect(result.current.d.doctors.some((d) => d.id === amina)).toBe(true);
    act(() => { expect(result.current.d.deleteDoctor(ifrah).ok).toBe(true); });
    expect(result.current.d.doctors).toHaveLength(6);
    // A doctor whose only appointment is cancelled still has history, so is still protected.
    let id = "";
    act(() => { const r = result.current.d.addDoctor(NEW_DOCTOR); if (r.ok) id = r.doctor.id; });
    let appt = "";
    act(() => { const r = result.current.a.addAppointment(book(omar, id, T10)); if (r.ok) appt = r.appointment.id; });
    act(() => { result.current.a.changeStatus(appt, "cancelled"); });
    act(() => { expect(result.current.d.deleteDoctor(id).ok).toBe(false); });
  });

  it("I12. conflict rules are unchanged for new doctors (overlap refused, back-to-back and other doctor allowed)", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.d.addDoctor(NEW_DOCTOR); if (r.ok) id = r.doctor.id; });
    act(() => { result.current.a.addAppointment(book(omar, id, T10)); });
    act(() => {
      const r = result.current.a.addAppointment(book(sahra, id, T1015));
      expect(!r.ok && r.error.code).toBe("slot.conflict");
    });
    act(() => { expect(result.current.a.addAppointment(book(sahra, id, "2030-03-12T07:30:00.000Z")).ok).toBe(true); });
    act(() => { expect(result.current.a.addAppointment(book(sahra, layla, T1015)).ok).toBe(true); });
  });

  it("I13. the sample appointments are exactly the Milestone 3 ones (nothing rewritten)", () => {
    const { result } = setup();
    const byId = new Map(result.current.a.appointments.map((a) => [a.id, a]));
    for (const original of MOCK_APPOINTMENTS) expect(byId.get(original.id)).toEqual(original);
  });
});

describe("staff management (data layer)", () => {
  const NEW_STAFF: StaffInput = {
    fullName: "Asha Nur", jobTitle: "Receptionist", department: "Front Desk", email: "asha.nur@example.com",
    phone: "+000 555 0399", employmentType: "part_time", employmentStatus: "active", startDate: "",
  };

  it("I14. creates, edits, deactivates and deletes a staff member", () => {
    const { result } = setup();
    expect(result.current.s.staff).toHaveLength(7);
    let id = "";
    act(() => { const r = result.current.s.addStaff(NEW_STAFF); expect(r.ok).toBe(true); if (r.ok) id = r.member.id; });
    expect(result.current.s.staff).toHaveLength(8);
    act(() => { expect(result.current.s.updateStaff(id, { ...NEW_STAFF, jobTitle: "Front Desk Lead" }).ok).toBe(true); });
    expect(result.current.s.staff.find((m) => m.id === id)?.jobTitle).toBe("Front Desk Lead");
    act(() => { expect(result.current.s.setEmploymentStatus(id, "inactive").ok).toBe(true); });
    expect(result.current.s.staff.find((m) => m.id === id)?.employmentStatus).toBe("inactive");
    act(() => { expect(result.current.s.deleteStaff(id).ok).toBe(true); });
    expect(result.current.s.staff).toHaveLength(7);
  });

  it("I15. refuses a duplicate staff email and unknown IDs", () => {
    const { result } = setup();
    act(() => {
      const r = result.current.s.addStaff({ ...NEW_STAFF, email: "nimco.farah@example.com" });
      expect(!r.ok && r.error.code).toBe("email.duplicate");
    });
    act(() => { expect(result.current.s.updateStaff("nope", NEW_STAFF).ok).toBe(false); });
    act(() => { expect(result.current.s.deleteStaff("nope").ok).toBe(false); });
  });

  it("I16. staff changes never touch doctors, patients or appointments", () => {
    const { result } = setup();
    const before = [snapshot(result), JSON.stringify(result.current.d.doctors), JSON.stringify(result.current.p.patients)];
    act(() => { result.current.s.deleteStaff(result.current.s.staff[0].id); });
    expect([snapshot(result), JSON.stringify(result.current.d.doctors), JSON.stringify(result.current.p.patients)]).toEqual(before);
  });
});

describe("patients still work alongside doctors", () => {
  // Phase 1: patient delete was replaced by archive, which keeps every appointment.
  it("I17. archiving a patient keeps all appointments, and doctors are unaffected", () => {
    const { result } = setup();
    const doctorsBefore = JSON.stringify(result.current.d.doctors);
    act(() => { expect(result.current.p.archivePatient(sahra).ok).toBe(true); });
    expect(result.current.a.appointments).toHaveLength(28);
    expect(JSON.stringify(result.current.d.doctors)).toBe(doctorsBefore);
  });
});
