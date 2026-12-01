// Milestone 4: doctor rules that need no React (validation, search/filters, availability).
import { describe, expect, it } from "vitest";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { EMPTY_DOCTOR_FORM, type Doctor, type DoctorFormValues } from "@/features/doctors/types";
import { parseDoctorForm } from "@/features/doctors/validation";
import { getDoctorErrorMessage } from "@/features/doctors/validation-messages";
import {
  NO_DOCTOR_FILTERS,
  doctorToFormValues,
  filterDoctors,
  formatSchedule,
  formatWorkingDays,
  getDoctorInitials,
} from "@/features/doctors/utils";
import { checkDoctorAvailability, isBookable, needsAvailabilityCheck, weekdayOf } from "@/features/appointments/scheduling";
import { getAppointmentErrorMessage } from "@/features/appointments/validation-messages";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

const TZ = "Africa/Mogadishu"; // UTC+3, no daylight saving
const byName = (name: string) => MOCK_DOCTORS.find((d) => d.fullName === name)!;
const layla = byName("Dr. Layla Ismail"); // Sat–Thu 08:00–16:00
const faisal = byName("Dr. Faisal Noor"); // on leave
const ifrah = byName("Dr. Ifrah Jama"); // inactive

const valid: DoctorFormValues = {
  ...EMPTY_DOCTOR_FORM,
  fullName: "  Dr.   Sahra   Ali ",
  specialty: "Neurology",
  email: " Sahra.Ali@Example.com ",
  phone: "+000 555 0999",
  licenseNumber: "med-77001",
  qualifications: "MBBS",
  yearsOfExperience: "7",
  workingDays: ["tue", "sat", "mon"],
  workStart: "09:00",
  workEnd: "15:00",
};
const ctx = { doctors: MOCK_DOCTORS };
const errorsOf = (values: Partial<DoctorFormValues>, c: Parameters<typeof parseDoctorForm>[1] = ctx) => {
  const r = parseDoctorForm({ ...valid, ...values }, c);
  return r.success ? {} : r.errors;
};

describe("doctor validation", () => {
  it("V1. accepts a complete form and normalises it", () => {
    const r = parseDoctorForm(valid, ctx);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data).toEqual({
      fullName: "Dr. Sahra Ali",
      specialty: "Neurology",
      email: "sahra.ali@example.com",
      phone: "+000 555 0999",
      licenseNumber: "MED-77001",
      qualifications: "MBBS",
      yearsOfExperience: 7,
      workingDays: ["sat", "mon", "tue"], // week order, not click order
      workingHours: { start: "09:00", end: "15:00" },
      availability: "available",
      status: "active",
    });
  });

  it("V2. an empty form reports every required field", () => {
    const r = parseDoctorForm({ ...EMPTY_DOCTOR_FORM, workingDays: [], workStart: "", workEnd: "" }, ctx);
    expect(r.success).toBe(false);
    if (r.success) return;
    expect(Object.keys(r.errors).sort()).toEqual(
      ["email", "fullName", "licenseNumber", "phone", "specialty", "workEnd", "workStart", "workingDays"].sort(),
    );
    expect(getDoctorErrorMessage(r.errors.fullName!)).toBe("Enter the doctor's full name.");
    expect(getDoctorErrorMessage(r.errors.workingDays!)).toBe("Select at least one working day.");
  });

  it("V3. optional fields may be empty", () => {
    const r = parseDoctorForm({ ...valid, qualifications: "", yearsOfExperience: "" }, ctx);
    expect(r.success && r.data.yearsOfExperience).toBeNull();
  });

  it.each([["-1"], ["2.5"], ["71"], ["ten"]])("V4. years of experience %s is rejected", (years) => {
    expect(errorsOf({ yearsOfExperience: years }).yearsOfExperience?.code).toBe("yearsOfExperience.invalid");
  });

  it("V5. the working day must end after it starts", () => {
    expect(errorsOf({ workStart: "15:00", workEnd: "15:00" }).workEnd?.code).toBe("workEnd.notAfterStart");
    expect(errorsOf({ workStart: "16:00", workEnd: "09:00" }).workEnd?.code).toBe("workEnd.notAfterStart");
    expect(errorsOf({ workStart: "25:00" }).workStart?.code).toBe("workStart.invalid");
  });

  it("V6. email and licence must be unique in the clinic, ignoring case and spaces", () => {
    expect(errorsOf({ email: "LAYLA.ISMAIL@example.com" }).email?.code).toBe("email.duplicate");
    expect(errorsOf({ licenseNumber: "med 20431" }).licenseNumber?.code).toBe("licenseNumber.duplicate");
  });

  it("V7. editing a doctor is not a duplicate of itself", () => {
    const r = parseDoctorForm(doctorToFormValues(layla), { doctors: MOCK_DOCTORS, editingId: layla.id });
    expect(r.success).toBe(true);
  });

  it("V8. bad name, phone, email and licence formats are rejected", () => {
    const e = errorsOf({ fullName: "Dr. 123", phone: "abc", email: "not-an-email", licenseNumber: "#$" });
    expect(e.fullName?.code).toBe("fullName.invalidChars");
    expect(e.phone?.code).toBe("phone.invalidChars");
    expect(e.email?.code).toBe("email.invalid");
    expect(e.licenseNumber?.code).toBe("licenseNumber.invalid");
  });
});

describe("doctor search and filters", () => {
  const all = MOCK_DOCTORS;
  const names = (list: Doctor[]) => list.map((d) => d.fullName);

  it("F1. no filters shows everyone, including inactive doctors", () => {
    expect(filterDoctors(all, NO_DOCTOR_FILTERS)).toHaveLength(7);
  });
  it("F2. search matches name, specialisation, email, licence and phone digits", () => {
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, query: "amina" }))).toEqual(["Dr. Amina Yusuf"]);
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, query: "cardio" }))).toEqual(["Dr. Amina Yusuf"]);
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, query: "den-04112" }))).toEqual(["Dr. Zeynep Kaya"]);
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, query: "5550204" }))).toEqual(["Dr. Hassan Warsame"]);
    expect(filterDoctors(all, { ...NO_DOCTOR_FILTERS, query: "nobody here" })).toHaveLength(0);
  });
  it("F3. status, availability, specialisation and working-day filters", () => {
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, status: "inactive" }))).toEqual(["Dr. Ifrah Jama"]);
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, availability: "on_leave" }))).toEqual(["Dr. Faisal Noor"]);
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, specialty: "Pediatrics" }))).toEqual(["Dr. Mohamed Abdillahi"]);
    expect(names(filterDoctors(all, { ...NO_DOCTOR_FILTERS, workingDay: "fri" }))).toEqual(["Dr. Amina Yusuf"]);
  });
  it("F4. filters combine with search", () => {
    expect(filterDoctors(all, { ...NO_DOCTOR_FILTERS, status: "active", query: "ifrah" })).toHaveLength(0);
  });
});

describe("doctor display helpers", () => {
  it("H1. working days collapse runs of three or more", () => {
    expect(formatWorkingDays(["sat", "sun", "mon", "tue", "wed", "thu"])).toBe("Sat–Thu");
    expect(formatWorkingDays(["sat", "mon", "wed", "thu"])).toBe("Sat, Mon, Wed, Thu");
    expect(formatWorkingDays(["sat", "sun", "mon", "tue", "wed", "thu", "fri"])).toBe("Every day");
    expect(formatWorkingDays([])).toBe("No working days");
  });
  it("H2. schedule and initials", () => {
    expect(formatSchedule(layla, DEMO_CLINIC.settings)).toBe("Sat–Thu · 8:00 AM – 4:00 PM");
    expect(getDoctorInitials("Dr. Layla Ismail")).toBe("LI");
  });
});

describe("doctor availability rule (booking)", () => {
  // 2030-03-12 is a Tuesday. 07:00Z = 10:00 at the clinic.
  const slot = (startsAt: string, durationMinutes = 30) => ({ startsAt, durationMinutes });

  it("A1. an active, available doctor inside working hours is fine", () => {
    expect(checkDoctorAvailability(layla, slot("2030-03-12T07:00:00.000Z"), TZ)).toBeNull();
  });
  it("A2. inactive and on-leave doctors are refused", () => {
    expect(checkDoctorAvailability(ifrah, slot("2030-03-11T06:00:00.000Z"), TZ)?.code).toBe("doctorId.inactive");
    expect(checkDoctorAvailability(faisal, slot("2030-03-12T07:00:00.000Z"), TZ)?.code).toBe("doctorId.onLeave");
    expect(isBookable(layla)).toBe(true);
    expect(isBookable(faisal)).toBe(false);
    expect(isBookable(ifrah)).toBe(false);
  });
  it("A3. a day the doctor doesn't work is refused (Friday for Layla)", () => {
    const r = checkDoctorAvailability(layla, slot("2030-03-15T07:00:00.000Z"), TZ);
    expect(r?.code).toBe("date.notWorkingDay");
    expect(getAppointmentErrorMessage(r!, DEMO_CLINIC.settings)).toBe(
      "This doctor doesn't work on Fridays. Working days: Sat–Thu. Choose another date or doctor.",
    );
  });
  it("A4. the WHOLE appointment must fit inside the hours (boundaries included)", () => {
    expect(checkDoctorAvailability(layla, slot("2030-03-12T05:00:00.000Z"), TZ)).toBeNull(); // 08:00 start
    expect(checkDoctorAvailability(layla, slot("2030-03-12T12:30:00.000Z"), TZ)).toBeNull(); // 15:30–16:00
    const early = checkDoctorAvailability(layla, slot("2030-03-12T04:45:00.000Z"), TZ); // 07:45
    expect(early?.code).toBe("time.outsideWorkingHours");
    const late = checkDoctorAvailability(layla, slot("2030-03-12T12:45:00.000Z"), TZ); // 15:45–16:15
    expect(late?.code).toBe("time.outsideWorkingHours");
    expect(getAppointmentErrorMessage(late!, DEMO_CLINIC.settings)).toBe(
      "This is outside the doctor's working hours (8:00 AM to 4:00 PM). The whole appointment must fit inside them.",
    );
  });
  it("A5. weekdayOf reads the calendar date", () => {
    expect(weekdayOf("2030-03-12")).toBe("tue");
    expect(weekdayOf("2030-03-15")).toBe("fri");
  });
  it("A6. when the rule applies: new and moved bookings yes, history and unchanged bookings no", () => {
    const base = { doctorId: "d1", startsAt: "2030-03-12T07:00:00.000Z", durationMinutes: 30 };
    expect(needsAvailabilityCheck({ ...base, status: "scheduled" })).toBe(true); // new
    expect(needsAvailabilityCheck({ ...base, status: "confirmed" }, { ...base, status: "scheduled" })).toBe(false); // confirm
    expect(needsAvailabilityCheck({ ...base, status: "completed" }, { ...base, status: "confirmed" })).toBe(false); // complete
    expect(needsAvailabilityCheck({ ...base, status: "scheduled" }, { ...base, status: "cancelled" })).toBe(true); // un-cancel
    expect(needsAvailabilityCheck({ ...base, doctorId: "d2", status: "scheduled" }, { ...base, status: "scheduled" })).toBe(true);
    expect(needsAvailabilityCheck({ ...base, durationMinutes: 60, status: "scheduled" }, { ...base, status: "scheduled" })).toBe(true);
    expect(needsAvailabilityCheck({ ...base, startsAt: "2030-03-12T07:15:00.000Z", status: "scheduled" }, { ...base, status: "scheduled" })).toBe(true);
  });
});

describe("sample data stays consistent", () => {
  it("S1. every sample appointment fits its doctor's schedule, and the original 5 doctor IDs are unchanged", async () => {
    const { MOCK_APPOINTMENTS } = await import("@/features/appointments/mock-data");
    for (const appointment of MOCK_APPOINTMENTS) {
      const doctor = MOCK_DOCTORS.find((d) => d.id === appointment.doctorId)!;
      expect(doctor, appointment.id).toBeDefined();
      expect(checkDoctorAvailability(doctor, appointment, TZ), appointment.id).toBeNull();
    }
    expect(MOCK_DOCTORS.slice(0, 5).map((d) => d.id)).toEqual([
      "cf46640b-a310-570a-80d2-c7f5b687c0f6",
      "95ab49ab-1848-565d-82cc-648f3657df26",
      "f8762a82-c422-5fdc-9b44-95281ace1d45",
      "b960ce90-0be4-55fd-92a1-e7f941aed4a0",
      "26c7a143-f449-5a5d-99e0-ac102e083306",
    ]);
    expect(new Set(MOCK_DOCTORS.map((d) => d.id)).size).toBe(MOCK_DOCTORS.length);
  });
});
