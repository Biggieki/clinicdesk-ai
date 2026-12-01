// Milestone 4: staff rules that need no React (validation, search/filters) + shared person-field rules.
import { describe, expect, it } from "vitest";
import { MOCK_STAFF } from "@/features/staff/mock-data";
import { EMPTY_STAFF_FORM, type StaffFormValues } from "@/features/staff/types";
import { NO_STAFF_FILTERS, filterStaff, staffToFormValues } from "@/features/staff/utils";
import { parseStaffForm } from "@/features/staff/validation";
import { getStaffErrorMessage } from "@/features/staff/validation-messages";
import { parsePatientForm } from "@/features/patients/validation";
import { getErrorMessage } from "@/features/patients/validation-messages";
import { matchesQuery } from "@/features/patients/utils";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";

const valid: StaffFormValues = {
  ...EMPTY_STAFF_FORM,
  fullName: " Asha  Nur ",
  jobTitle: "Receptionist",
  department: "Front Desk",
  email: "Asha.Nur@Example.com",
  phone: "+000 555 0399",
  startDate: "2027-01-04",
};
const ctx = { staff: MOCK_STAFF };

describe("staff validation", () => {
  it("T1. accepts a complete form and normalises it", () => {
    const r = parseStaffForm(valid, ctx);
    expect(r.success && r.data).toEqual({
      fullName: "Asha Nur", jobTitle: "Receptionist", department: "Front Desk",
      email: "asha.nur@example.com", phone: "+000 555 0399",
      employmentType: "full_time", employmentStatus: "active", startDate: "2027-01-04",
    });
  });
  it("T2. an empty form reports the five required fields", () => {
    const r = parseStaffForm(EMPTY_STAFF_FORM, ctx);
    expect(!r.success && Object.keys(r.errors).sort()).toEqual(["department", "email", "fullName", "jobTitle", "phone"]);
    if (!r.success) expect(getStaffErrorMessage(r.errors.fullName!)).toBe("Enter the staff member's full name.");
  });
  it("T3. duplicate email (any case) is refused, but not against itself when editing", () => {
    const r = parseStaffForm({ ...valid, email: "NIMCO.FARAH@example.com" }, ctx);
    expect(!r.success && r.errors.email?.code).toBe("email.duplicate");
    const self = MOCK_STAFF[0];
    expect(parseStaffForm(staffToFormValues(self), { staff: MOCK_STAFF, editingId: self.id }).success).toBe(true);
  });
  it("T4. start date is optional but must be a real date", () => {
    expect(parseStaffForm({ ...valid, startDate: "" }, ctx).success).toBe(true);
    const r = parseStaffForm({ ...valid, startDate: "2027-02-30" }, ctx);
    expect(!r.success && r.errors.startDate?.code).toBe("startDate.invalid");
  });
});

describe("staff search and filters", () => {
  const names = (q: Partial<typeof NO_STAFF_FILTERS>) => filterStaff(MOCK_STAFF, { ...NO_STAFF_FILTERS, ...q }).map((m) => m.fullName);
  it("T5. search by name, job title, department, email or phone digits", () => {
    expect(names({ query: "nimco" })).toEqual(["Nimco Farah"]);
    expect(names({ query: "pharmacist" })).toEqual(["Sagal Mohamud"]);
    expect(names({ query: "5550304" })).toEqual(["Kemal Aydın"]);
    expect(names({ query: "nursing" }).sort()).toEqual(["Abdirahman Said", "Hibo Aden"]);
  });
  it("T6. department and employment status filters", () => {
    expect(names({ department: "Nursing", employmentStatus: "on_leave" })).toEqual(["Hibo Aden"]);
    expect(names({ employmentStatus: "inactive" })).toEqual(["Ladan Osman"]);
    expect(names({ department: "Finance", query: "nimco" })).toEqual([]);
  });
});

describe("shared person-field rules did not change patient behaviour", () => {
  it("P1. patient messages and rules are unchanged", () => {
    const r = parsePatientForm({ fullName: "", phone: "12", gender: "", dateOfBirth: "", email: "bad", status: "active" }, "2026-12-01");
    expect(r.success).toBe(false);
    if (r.success) return;
    expect(getErrorMessage(r.errors.fullName!)).toBe("Enter the patient's full name.");
    expect(getErrorMessage(r.errors.phone!)).toBe("A phone number needs between 7 and 15 digits.");
    expect(getErrorMessage(r.errors.email!)).toBe("Enter a valid email address, like name@example.com.");
    expect(parsePatientForm({ fullName: "Ali", phone: "+000 555 0101", gender: "male", dateOfBirth: "1990-01-01", email: "", status: "active" }, "2026-12-01").success).toBe(true);
  });
  it("P2. patient search still matches name, patient ID and phone digits", () => {
    const omar = MOCK_PATIENTS.find((p) => p.fullName === "Omar Yusuf")!;
    expect(matchesQuery(omar, "omar")).toBe(true);
    expect(matchesQuery(omar, "cd-1008")).toBe(true);
    expect(matchesQuery(omar, "5550108")).toBe(true);
    expect(matchesQuery(omar, "zzz")).toBe(false);
  });
});
