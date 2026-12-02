// Phase 1 regression tests:
//   * the scheduling time zone is the time zone of the clinic being processed;
//   * the Overview dashboard shows live sample data, not hard-coded numbers;
//   * the refreshed sample appointments are realistic and consistent.
import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { addDays, formatLongDate, utcToZonedParts } from "@/lib/datetime";
import { DEMO_CLINIC, SECOND_DEMO_CLINIC, clinicTimeZone, findClinic } from "@/lib/tenant/current-clinic";
import { MOCK_APPOINTMENTS, SAMPLE_DATA_TODAY } from "@/features/appointments/mock-data";
import { checkDoctorAvailability, checkPatientBookable } from "@/features/appointments/scheduling";
import { UPCOMING_STATUSES } from "@/features/appointments/types";
import { useAppointments } from "@/features/appointments/use-appointments";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import { usePatients } from "@/features/patients/use-patients";
import {
  DashboardDate, DashboardRecentPatients, DashboardSchedule, DashboardStats,
} from "@/features/dashboard/components/dashboard-overview";
import { appointmentsOn, recentPatients, summarizeDay, upcomingFrom } from "@/features/dashboard/summary";
import { A, B, BOTH_CLINICS, doctorB, patientB } from "./fixtures/second-clinic";

afterEach(() => { vi.useRealTimers(); });

describe("each clinic is scheduled in its OWN time zone", () => {
  // Tuesday 12 March 2030. Clinic A (Mogadishu) is UTC+3, Clinic B (Toronto) is UTC-4 that day.
  const T_0700Z = "2030-03-12T07:00:00.000Z"; // 10:00 in Mogadishu, 03:00 in Toronto
  const T_1400Z = "2030-03-12T14:00:00.000Z"; // 17:00 in Mogadishu, 10:00 in Toronto
  const bookB = (startsAt: string) => ({ patientId: patientB.id, doctorId: doctorB.id, startsAt, durationMinutes: 30, reason: "" });

  function setup() {
    const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider {...BOTH_CLINICS}>{children}</DemoDataProvider>;
    // No time zone passed: the hook must look up each clinic's own.
    return renderHook(() => ({ a: useAppointments(A), b: useAppointments(B) }), { wrapper });
  }

  it("TZ1. the registry knows both clinics and their different time zones", () => {
    expect(clinicTimeZone(A)).toBe("Africa/Mogadishu");
    expect(clinicTimeZone(B)).toBe("America/Toronto");
    expect(findClinic(B)).toBe(SECOND_DEMO_CLINIC);
  });

  it("TZ2. Clinic B's doctor (09:00-17:00) is checked against Toronto time, not the demo clinic's", () => {
    const { result } = setup();
    act(() => {
      // 10:00 Toronto: inside hours. (In Mogadishu time this would be 17:00, outside.)
      expect(result.current.b.addAppointment(bookB("2030-03-12T15:00:00.000Z")).ok).toBe(true);
      // 03:00 Toronto: outside hours. (In Mogadishu time this would be 10:00, inside.)
      const early = result.current.b.addAppointment(bookB(T_0700Z));
      expect(!early.ok && early.error.code).toBe("time.outsideWorkingHours");
    });
  });

  it("TZ3. Clinic A is still checked against Mogadishu time in the same store", () => {
    const { result } = setup();
    const omar = MOCK_PATIENTS.find((p) => p.fullName === "Omar Yusuf")!.id;
    const layla = MOCK_DOCTORS.find((d) => d.fullName === "Dr. Layla Ismail")!.id; // 08:00-16:00
    act(() => {
      expect(result.current.a.addAppointment({ patientId: omar, doctorId: layla, startsAt: T_0700Z, durationMinutes: 30, reason: "" }).ok).toBe(true);
      const late = result.current.a.addAppointment({ patientId: omar, doctorId: layla, startsAt: T_1400Z, durationMinutes: 30, reason: "" });
      expect(!late.ok && late.error.code).toBe("time.outsideWorkingHours");
    });
  });

  it("TZ4. an explicit time zone still wins, and an unknown clinic fails loudly instead of borrowing one", () => {
    const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider {...BOTH_CLINICS}>{children}</DemoDataProvider>;
    const explicit = renderHook(() => useAppointments(B, "Africa/Mogadishu"), { wrapper });
    act(() => {
      // 10:00 Mogadishu is 03:00 Toronto, but the caller said Mogadishu.
      expect(explicit.result.current.addAppointment(bookB(T_0700Z)).ok).toBe(true);
    });
    expect(() => clinicTimeZone("clinic_unknown")).toThrow(/Unknown clinic/);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAppointments("clinic_unknown"), { wrapper })).toThrow(/Unknown clinic/);
    spy.mockRestore();
  });
});

describe("dashboard numbers are calculated from the store", () => {
  const tz = DEMO_CLINIC.settings.timeZone;
  const ours = MOCK_APPOINTMENTS.filter((a) => a.clinicId === A);

  it("DB1. summary helpers: today's visits, upcoming visits and recent patients", () => {
    const today = appointmentsOn(ours, SAMPLE_DATA_TODAY, tz);
    expect(today).toHaveLength(4);
    expect(today.map((a) => utcToZonedParts(a.startsAt, tz)?.time)).toEqual(["09:00", "10:30", "13:00", "15:00"]);
    expect(summarizeDay(ours, SAMPLE_DATA_TODAY, tz)).toEqual({ booked: 4, completed: 2, upcoming: 2, noShow: 0, completedPercent: 50 });
    expect(upcomingFrom(ours, SAMPLE_DATA_TODAY, tz)).toHaveLength(14);
    expect(summarizeDay([], SAMPLE_DATA_TODAY, tz).completedPercent).toBe(0);
    const recent = recentPatients(MOCK_PATIENTS.map((p) => (p.patientNumber === "CD-1010" ? { ...p, archivedAt: "2026-12-01T00:00:00Z" } : p)), 3);
    expect(recent.map((p) => p.patientNumber)).toEqual(["CD-1009", "CD-1008", "CD-1007"]); // archived CD-1010 left out
  });

  function renderDashboard() {
    return render(
      <DemoDataProvider>
        <p data-testid="date"><DashboardDate clinic={DEMO_CLINIC} /></p>
        <DashboardStats clinic={DEMO_CLINIC} />
        <DashboardSchedule clinic={DEMO_CLINIC} />
        <DashboardRecentPatients clinic={DEMO_CLINIC} />
      </DemoDataProvider>,
    );
  }
  const card = (label: string) => screen.getByText(label).closest("article")!.querySelector(".stat-value")!;

  it("DB2. on the sample day, every card and panel shows live values (no fake numbers or names)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T06:00:00.000Z")); // 09:00 on 2 Dec at the clinic
    const { container } = renderDashboard();
    expect(screen.getByTestId("date")).toHaveTextContent("WEDNESDAY, DECEMBER 2, 2026");
    expect(card("Total Patients")).toHaveTextContent("10");
    expect(card("Appointments Today")).toHaveTextContent("4");
    expect(card("Available Doctors")).toHaveTextContent("5");
    expect(card("Upcoming Visits")).toHaveTextContent("14");
    expect(screen.getByRole("heading", { name: "Today's appointments" })).toBeInTheDocument();
    expect(screen.getByText("Hodan Warsame", { selector: ".appointment-row strong" })).toBeInTheDocument();
    expect(screen.getByText("Dr. Hassan Warsame · Mole check")).toBeInTheDocument();
    expect(container.querySelector(".activity-number")).toHaveTextContent("50%");
    expect(screen.getByText("2 not yet completed")).toBeInTheDocument();
    // The old hard-coded values are gone.
    for (const fake of ["1,284", "+12.5%", "Pending Reports", "36 booked", "Dr. Hassan ·", "vs. last period"]) {
      expect(container.textContent).not.toContain(fake);
    }
    // Recently registered = newest three sample patients.
    expect(screen.getByText("Registered Nov 19, 2026")).toBeInTheDocument();
  });

  it("DB3. on a day with nothing booked, the panel lists the next appointments instead", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${addDays(SAMPLE_DATA_TODAY, 2)}T09:00:00.000Z`)); // a Friday: no sample visits
    renderDashboard();
    expect(card("Appointments Today")).toHaveTextContent("0");
    expect(screen.getByRole("heading", { name: "Next appointments" })).toBeInTheDocument();
    expect(screen.getAllByText(/^Dec \d+, 2026/, { selector: ".time-block" }).length).toBe(4);
  });

  it("DB4. archiving a patient lowers Total Patients and removes them from Recently registered", () => {
    const wrapper = ({ children }: { children: ReactNode }) => <DemoDataProvider>{children}</DemoDataProvider>;
    function Probe() {
      const { archivePatient } = usePatients(A);
      return <button onClick={() => archivePatient(MOCK_PATIENTS[0].id)}>archive-newest</button>;
    }
    render(<><Probe /><DashboardStats clinic={DEMO_CLINIC} /><DashboardRecentPatients clinic={DEMO_CLINIC} /></>, { wrapper });
    expect(screen.getByText("Hodan Warsame")).toBeInTheDocument();
    act(() => { screen.getByText("archive-newest").click(); });
    expect(card("Total Patients")).toHaveTextContent("9");
    expect(screen.queryByText("Hodan Warsame")).not.toBeInTheDocument();
  });

  it("DB6. a mistyped clinic locale can't crash the dashboard date; Turkish upper-cases correctly", () => {
    // Code-review fix: formatLongDate used to call Intl.DateTimeFormat with no fallback.
    expect(() => formatLongDate(SAMPLE_DATA_TODAY, { locale: "en_US" })).not.toThrow();
    expect(formatLongDate(SAMPLE_DATA_TODAY, { locale: "en_US" })).toBe("Wednesday, December 2, 2026");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T06:00:00.000Z"));
    const turkish = { ...DEMO_CLINIC, settings: { ...DEMO_CLINIC.settings, locale: "tr-TR" } };
    render(<DemoDataProvider><p data-testid="tr"><DashboardDate clinic={turkish} /></p></DemoDataProvider>);
    expect(screen.getByTestId("tr")).toHaveTextContent("2 ARALIK 2026 ÇARŞAMBA");
  });

  it("DB5. the server render shows placeholders for date-based values, so it can't disagree with the browser", () => {
    const html = renderToString(
      <DemoDataProvider><DashboardDate clinic={DEMO_CLINIC} /><DashboardStats clinic={DEMO_CLINIC} /></DemoDataProvider>,
    );
    expect(html).toContain("TODAY");
    expect(html).toContain("–"); // Appointments Today / Upcoming Visits wait for the browser
  });
});

describe("refreshed sample appointments", () => {
  const byId = <T extends { id: string }>(list: readonly T[], id: string) => list.find((x) => x.id === id)!;

  it("SD1. anchored on a Wednesday, with history before it, visits on it, and three weeks after it", () => {
    expect(new Date(`${SAMPLE_DATA_TODAY}T12:00:00Z`).getUTCDay()).toBe(3);
    const tz = DEMO_CLINIC.settings.timeZone;
    const dates = MOCK_APPOINTMENTS.map((a) => utcToZonedParts(a.startsAt, tz)!.date);
    expect(dates.filter((d) => d < SAMPLE_DATA_TODAY).length).toBe(12);
    expect(dates.filter((d) => d === SAMPLE_DATA_TODAY).length).toBe(4);
    expect(dates.filter((d) => d > SAMPLE_DATA_TODAY).length).toBe(12);
    expect(dates.some((d) => d >= addDays(SAMPLE_DATA_TODAY, 14))).toBe(true);
  });

  it("SD2. past visits are history (completed / no-show / cancelled); none is still 'scheduled'", () => {
    const tz = DEMO_CLINIC.settings.timeZone;
    const past = MOCK_APPOINTMENTS.filter((a) => utcToZonedParts(a.startsAt, tz)!.date < SAMPLE_DATA_TODAY);
    expect(past.every((a) => !UPCOMING_STATUSES.includes(a.status))).toBe(true);
  });

  it("SD3. every upcoming visit fits its doctor's schedule and is for an active, non-archived patient", () => {
    for (const a of MOCK_APPOINTMENTS.filter((x) => UPCOMING_STATUSES.includes(x.status))) {
      expect([a.reason, checkDoctorAvailability(byId(MOCK_DOCTORS, a.doctorId), a, DEMO_CLINIC.settings.timeZone)]).toEqual([a.reason, null]);
      expect([a.reason, checkPatientBookable(byId(MOCK_PATIENTS, a.patientId))]).toEqual([a.reason, null]);
    }
  });

  it("SD4. IDs are unique UUIDs and every booking was made before its visit", () => {
    expect(new Set(MOCK_APPOINTMENTS.map((a) => a.id)).size).toBe(MOCK_APPOINTMENTS.length);
    for (const a of MOCK_APPOINTMENTS) {
      expect(a.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
      expect(Date.parse(a.createdAt)).toBeLessThan(Date.parse(a.startsAt));
    }
  });
});
