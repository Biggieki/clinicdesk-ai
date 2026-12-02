// Doctor-conflict tests (added 1 Dec 2026 for "Show clear doctor conflict message").
// Part A: the validation rule the form uses. Part B: the data layer (form bypassed).
// Part C: the real screen, checking WHAT the person sees and WHERE.
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { parseAppointmentForm } from "@/features/appointments/validation";
import { getAppointmentErrorMessage } from "@/features/appointments/validation-messages";
import { useAppointments } from "@/features/appointments/use-appointments";
import { AppointmentsManager } from "@/features/appointments/components/appointments-manager";
import type { Appointment, AppointmentStatus } from "@/features/appointments/types";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";

const HEADLINE = "This doctor already has an appointment during this time.";

// ---------- A. validation rule ----------
const existing = (over: Partial<Appointment> = {}): Appointment => ({
  id: "a1", clinicId: "c", patientId: "p1", doctorId: "d1",
  startsAt: "2030-03-12T07:00:00.000Z", // 10:00 at the clinic (UTC+3), 30 minutes
  durationMinutes: 30, status: "scheduled", reason: "", createdAt: "2030-01-01T00:00:00.000Z", ...over,
});
const ctx = (appointments: Appointment[]) => ({
  timeZone: "Africa/Mogadishu", now: new Date("2030-01-01T00:00:00Z"),
  patientIds: new Set(["p1", "p2"]), doctorIds: new Set(["d1", "d2"]),
  appointments, status: "scheduled" as AppointmentStatus,
});
const form = (over: Record<string, string> = {}) => ({
  patientId: "p2", doctorId: "d1", date: "2030-03-12", time: "10:00", durationMinutes: "30", reason: "", ...over,
});

describe("A. validation rule: doctor conflicts", () => {
  it("A1. identical start, same doctor: rejected, and the ONLY error is slot.conflict on Time", () => {
    const r = parseAppointmentForm(form(), ctx([existing()]));
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(Object.keys(r.errors)).toEqual(["time"]);
      expect(r.errors.time?.code).toBe("slot.conflict");
    }
  });
  it.each([
    ["starts inside the existing one (10:15)", { time: "10:15" }],
    ["starts before and runs into it (09:45, 30 min)", { time: "09:45" }],
    ["wraps around it (09:30, 90 min)", { time: "09:30", durationMinutes: "90" }],
    ["sits inside a longer one", { time: "10:10", durationMinutes: "15" }],
  ])("A2. overlap is rejected: %s", (_label, over) => {
    const r = parseAppointmentForm(form(over), ctx([existing()]));
    expect(!r.success && r.errors.time?.code).toBe("slot.conflict");
  });
  it.each([["right after (10:30)", "10:30"], ["right before (09:30, ends 10:00)", "09:30"]])(
    "A3. back-to-back is allowed: %s", (_label, time) => {
      expect(parseAppointmentForm(form({ time }), ctx([existing()])).success).toBe(true);
    });
  it("A4. a different doctor at the same time is allowed", () => {
    expect(parseAppointmentForm(form({ doctorId: "d2" }), ctx([existing()])).success).toBe(true);
  });
  it.each(["cancelled", "no_show"] as const)("A5. a %s appointment does not block the slot", (status) => {
    expect(parseAppointmentForm(form(), ctx([existing({ status })])).success).toBe(true);
  });
  it.each(["scheduled", "confirmed", "completed"] as const)("A6. a %s appointment does block the slot", (status) => {
    expect(parseAppointmentForm(form(), ctx([existing({ status })])).success).toBe(false);
  });
  it("A7. the message starts with the plain-English headline and names the existing booking", () => {
    const r = parseAppointmentForm(form(), ctx([existing()]));
    const msg = !r.success && r.errors.time ? getAppointmentErrorMessage(r.errors.time, DEMO_CLINIC.settings) : "";
    expect(msg.startsWith(HEADLINE)).toBe(true);
    expect(msg).toMatch(/10:00 AM to 10:30 AM/);
    expect(getAppointmentErrorMessage({ code: "slot.conflict" }, DEMO_CLINIC.settings)).toBe(HEADLINE);
  });
});

// ---------- B. data layer ----------
const C = DEMO_CLINIC.id;
const layla = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Layla Ismail")!.id;
const amina = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Amina Yusuf")!.id;
const omar = MOCK_PATIENTS.find((p) => p.fullName === "Omar Yusuf")!.id;
// Second patient for bookings. Must be ACTIVE: inactive patients can no longer be booked (Phase 1),
// which is why this used to be Ismail Duale (inactive) and is now Sahra Osman (active).
const sahra = MOCK_PATIENTS.find((p) => p.fullName === "Sahra Osman")!.id;
const T10 = "2030-03-12T07:00:00.000Z";
const book = (patientId: string, doctorId: string, startsAt: string) => ({ patientId, doctorId, startsAt, durationMinutes: 30, reason: "" });
function setup() {
  const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider>{children}</DemoDataProvider>;
  return renderHook(() => useAppointments(C), { wrapper });
}

describe("B. data layer: doctor conflicts", () => {
  it("B1. refuses an identical start time for the same doctor", () => {
    const { result } = setup();
    act(() => { result.current.addAppointment(book(omar, layla, T10)); });
    let r!: ReturnType<typeof result.current.addAppointment>;
    act(() => { r = result.current.addAppointment(book(sahra, layla, T10)); });
    expect(!r.ok && r.error.code).toBe("slot.conflict");
  });
  it("B2. allows the identical time with another doctor", () => {
    const { result } = setup();
    act(() => { result.current.addAppointment(book(omar, layla, T10)); });
    act(() => { expect(result.current.addAppointment(book(sahra, amina, T10)).ok).toBe(true); });
  });
  it("B3. after cancelling, the identical slot can be booked again", () => {
    const { result } = setup();
    let id = "";
    act(() => { const r = result.current.addAppointment(book(omar, layla, T10)); if (r.ok) id = r.appointment.id; });
    act(() => { result.current.changeStatus(id, "cancelled"); });
    act(() => { expect(result.current.addAppointment(book(sahra, layla, T10)).ok).toBe(true); });
  });
});

// ---------- C. the screen ----------
async function bookViaForm(user: ReturnType<typeof userEvent.setup>, patient: RegExp, doctor: RegExp, time: string) {
  await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
  const f = screen.getByRole("region", { name: "New appointment" });
  const pick = (label: RegExp, option: RegExp) => {
    const select = within(f).getByLabelText(label) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: Array.from(select.options).find((o) => option.test(o.text))!.value } });
  };
  pick(/^Patient/, patient);
  pick(/^Doctor/, doctor);
  fireEvent.change(within(f).getByLabelText(/^Date/), { target: { value: "2030-03-12" } });
  fireEvent.change(within(f).getByLabelText(/^Time/), { target: { value: time } });
  await user.click(within(f).getByRole("button", { name: "Book appointment" }));
  return f;
}
const renderApp = () => render(<DemoDataProvider><AppointmentsManager clinic={DEMO_CLINIC} /></DemoDataProvider>);

describe("C. screen: what the person sees", () => {
  it("C1. same doctor, same date and time: the banner AND the Time field both explain the conflict", async () => {
    const user = userEvent.setup();
    renderApp();
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    expect(screen.getByText("29 appointments")).toBeInTheDocument();

    const f = await bookViaForm(user, /Sahra Osman/, /Layla Ismail/, "10:00");
    const banner = within(f).getByRole("alert");
    expect(banner).toHaveTextContent("Please correct the 1 highlighted field below.");
    expect(banner).toHaveTextContent(HEADLINE);

    // The message is attached to the Time input (screen readers read it with the field) ...
    const time = within(f).getByLabelText(/^Time/);
    expect(time).toHaveAttribute("aria-invalid", "true");
    expect(time).toHaveAccessibleDescription(expect.stringContaining(HEADLINE));
    expect(time).toHaveAccessibleDescription(expect.stringContaining("10:00 AM to 10:30 AM"));
    // ... and it is the only highlighted field, so "1 highlighted field" points to it.
    expect(within(f).getByLabelText(/^Doctor/)).not.toHaveAttribute("aria-invalid");
    expect(screen.getByText("29 appointments")).toBeInTheDocument(); // nothing was saved
  });
  it("C2. an overlapping (not identical) time shows the same explanation", async () => {
    const user = userEvent.setup();
    renderApp();
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    const f = await bookViaForm(user, /Sahra Osman/, /Layla Ismail/, "10:20");
    expect(within(f).getByLabelText(/^Time/)).toHaveAccessibleDescription(expect.stringContaining(HEADLINE));
  });
  it("C3. another doctor at the same time books normally", async () => {
    const user = userEvent.setup();
    renderApp();
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    await bookViaForm(user, /Sahra Osman/, /Amina Yusuf/, "10:00");
    expect(screen.getByText("30 appointments")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "New appointment" })).not.toBeInTheDocument();
  });
  it("C4. a cancelled appointment does not block a new booking in its slot", async () => {
    const user = userEvent.setup();
    renderApp();
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    await user.click(screen.getByRole("button", { name: /Cancel Omar Yusuf's appointment/ }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel appointment" }));
    await bookViaForm(user, /Sahra Osman/, /Layla Ismail/, "10:00");
    expect(screen.getByText(/Appointment booked: Sahra Osman with Dr. Layla Ismail/)).toBeInTheDocument();
    expect(screen.getByText("30 appointments")).toBeInTheDocument();
  });
  it("C5. editing an appointment into another one's slot shows the explanation too", async () => {
    const user = userEvent.setup();
    renderApp();
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    await bookViaForm(user, /Sahra Osman/, /Layla Ismail/, "11:00");
    // Sahra also has sample appointments, so pick the one booked above by its date.
    await user.click(screen.getByRole("button", { name: /Edit Sahra Osman's appointment on Mar 12, 2030/ }));
    const f = screen.getByRole("region", { name: "Edit appointment" });
    fireEvent.change(within(f).getByLabelText(/^Time/), { target: { value: "10:00" } });
    await user.click(within(f).getByRole("button", { name: "Save changes" }));
    expect(within(f).getByRole("alert")).toHaveTextContent(HEADLINE);
    expect(within(f).getByLabelText(/^Time/)).toHaveAccessibleDescription(expect.stringContaining(HEADLINE));
  });
});

// ---------- D. regression: Windows report after PR #3 (1 Dec 2026) ----------
// A generic banner with no conflict sentence means the rejection was NOT a doctor conflict.
describe("D. which error wins", () => {
  it("D1. same doctor, exact same start, typing Time BEFORE Date: banner still names the conflict", async () => {
    const user = userEvent.setup();
    renderApp();
    await bookViaForm(user, /Omar Yusuf/, /Layla Ismail/, "10:00");
    await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
    const f = screen.getByRole("region", { name: "New appointment" });
    const pick = (label: RegExp, option: RegExp) => {
      const select = within(f).getByLabelText(label) as HTMLSelectElement;
      fireEvent.change(select, { target: { value: Array.from(select.options).find((o) => option.test(o.text))!.value } });
    };
    pick(/^Patient/, /Sahra Osman/);
    pick(/^Doctor/, /Layla Ismail/);
    fireEvent.change(within(f).getByLabelText(/^Time/), { target: { value: "10:00" } });
    fireEvent.blur(within(f).getByLabelText(/^Time/));
    fireEvent.change(within(f).getByLabelText(/^Date/), { target: { value: "2030-03-12" } });
    fireEvent.blur(within(f).getByLabelText(/^Date/));
    await user.click(within(f).getByRole("button", { name: "Book appointment" }));
    expect(within(f).getByRole("alert")).toHaveTextContent(HEADLINE);
    expect(within(f).getByLabelText(/^Time/)).toHaveAccessibleDescription(expect.stringContaining(HEADLINE));
  });
  it("D2. a slot that is already in the past is rejected as 'past', not as a conflict (rule order is intentional)", () => {
    const now = new Date("2030-03-12T09:00:00Z"); // 12:00 at the clinic, after the 10:00 booking
    const r = parseAppointmentForm(form(), { ...ctx([existing()]), now });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(Object.keys(r.errors)).toEqual(["date"]);
      expect(r.errors.date?.code).toBe("date.past");
    }
  });
  it("D3. on screen, booking over a past sample appointment shows the generic banner and the 'future' message under Date", async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getAllByRole("button", { name: /New Appointment/ })[0]);
    const f = screen.getByRole("region", { name: "New appointment" });
    const select = (label: RegExp, option: RegExp) => {
      const s = within(f).getByLabelText(label) as HTMLSelectElement;
      fireEvent.change(s, { target: { value: Array.from(s.options).find((o) => option.test(o.text))!.value } });
    };
    select(/^Patient/, /Omar Yusuf/);
    select(/^Doctor/, /Amina Yusuf/);
    fireEvent.change(within(f).getByLabelText(/^Date/), { target: { value: "2026-11-23" } }); // sample: Amina, 10:00, completed
    fireEvent.change(within(f).getByLabelText(/^Time/), { target: { value: "10:00" } });
    await user.click(within(f).getByRole("button", { name: "Book appointment" }));
    const banner = within(f).getByRole("alert");
    expect(banner).toHaveTextContent("Please correct the 1 highlighted field below.");
    expect(banner).not.toHaveTextContent(HEADLINE);
    expect(within(f).getByLabelText(/^Date/)).toHaveAccessibleDescription("Choose a date and time in the future.");
  });
});
