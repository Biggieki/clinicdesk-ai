// Pure-logic tests: overlap rules, time-zone conversion, form validation.
import { describe, expect, it } from "vitest";
import { findConflict, overlaps } from "@/features/appointments/scheduling";
import { parseAppointmentForm } from "@/features/appointments/validation";
import type { Appointment } from "@/features/appointments/types";
import { zonedTimeToUtc, utcToZonedParts } from "@/lib/datetime";

const base: Appointment = {
  id: "a1", clinicId: "c", patientId: "p", doctorId: "d1",
  startsAt: "2030-03-12T07:00:00.000Z", durationMinutes: 30, status: "scheduled", reason: "", createdAt: "2030-01-01T00:00:00.000Z",
};

describe("overlaps / findConflict", () => {
  it("detects a partial overlap", () => {
    expect(overlaps(base, { startsAt: "2030-03-12T07:15:00.000Z", durationMinutes: 30 })).toBe(true);
  });
  it("allows back-to-back slots", () => {
    expect(overlaps(base, { startsAt: "2030-03-12T07:30:00.000Z", durationMinutes: 30 })).toBe(false);
  });
  it("a different doctor never conflicts", () => {
    expect(findConflict([base], { doctorId: "d2", startsAt: base.startsAt, durationMinutes: 30 })).toBeUndefined();
  });
  it("a cancelled appointment frees the slot", () => {
    expect(findConflict([{ ...base, status: "cancelled" }], { doctorId: "d1", startsAt: base.startsAt, durationMinutes: 30 })).toBeUndefined();
  });
  it("a no-show frees the slot, a completed one does not", () => {
    const c = { doctorId: "d1", startsAt: base.startsAt, durationMinutes: 30 };
    expect(findConflict([{ ...base, status: "no_show" }], c)).toBeUndefined();
    expect(findConflict([{ ...base, status: "completed" }], c)?.id).toBe("a1");
  });
  it("an appointment does not conflict with itself when edited", () => {
    expect(findConflict([base], { doctorId: "d1", startsAt: base.startsAt, durationMinutes: 30 }, "a1")).toBeUndefined();
  });
});

describe("time zones", () => {
  it("10:00 in Mogadishu (UTC+3) is 07:00 UTC", () => {
    expect(zonedTimeToUtc("2030-03-12", "10:00", "Africa/Mogadishu")).toBe("2030-03-12T07:00:00.000Z");
  });
  it("round-trips back to clinic wall-clock time", () => {
    expect(utcToZonedParts("2030-03-12T07:00:00.000Z", "Africa/Mogadishu")).toEqual({ date: "2030-03-12", time: "10:00" });
  });
  it("rejects a time skipped by a clock change, and impossible dates", () => {
    expect(zonedTimeToUtc("2030-03-31", "02:30", "Europe/Berlin")).toBeNull(); // spring forward
    expect(zonedTimeToUtc("2030-02-30", "10:00", "UTC")).toBeNull();
  });
});

describe("parseAppointmentForm", () => {
  const ctx = {
    timeZone: "Africa/Mogadishu", now: new Date("2030-01-01T00:00:00Z"),
    patientIds: new Set(["p"]), doctorIds: new Set(["d1", "d2"]),
    appointments: [base], status: "scheduled" as const,
  };
  const values = { patientId: "p", doctorId: "d1", date: "2030-03-12", time: "10:15", durationMinutes: "30", reason: "" };
  it("empty form gives the four required errors", () => {
    const r = parseAppointmentForm({ ...values, patientId: "", doctorId: "", date: "", time: "" }, ctx);
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(r.errors).sort()).toEqual(["date", "doctorId", "patientId", "time"]);
  });
  it("rejects an overlapping booking with slot.conflict on the time field", () => {
    const r = parseAppointmentForm(values, ctx);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.errors.time?.code).toBe("slot.conflict");
  });
  it("accepts back-to-back and converts to UTC", () => {
    const r = parseAppointmentForm({ ...values, time: "10:30" }, ctx);
    expect(r.success && r.data.startsAt).toBe("2030-03-12T07:30:00.000Z");
  });
  it("rejects a date in the past", () => {
    const r = parseAppointmentForm({ ...values, date: "2029-12-31", time: "10:00" }, ctx);
    expect(!r.success && r.errors.date?.code).toBe("date.past");
  });
});
