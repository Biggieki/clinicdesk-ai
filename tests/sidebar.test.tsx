// The sidebar's Appointments badge used to be a hard-coded "4". It now shows the clinic's
// appointments today (clinic time, cancelled left out): the same number as the dashboard's
// "Appointments Today" card. No number is shown when there is none, or before the browser
// knows today's date.
import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NavList, SidebarNav } from "@/components/app-shell/sidebar-nav";
import { DemoDataProvider } from "@/lib/demo-store/demo-data-provider";
import { DEMO_CLINIC, SECOND_DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import { useAppointments } from "@/features/appointments/use-appointments";
import { BOTH_CLINICS } from "./fixtures/second-clinic";

afterEach(() => { vi.useRealTimers(); });

const SAMPLE_DAY_9AM = new Date("2026-12-02T06:00:00.000Z"); // 09:00 on 2 Dec at the demo clinic: 4 visits today
const appointmentsLink = () => screen.getByRole("link", { name: /Appointments/ });
const badge = () => appointmentsLink().querySelector(".nav-count");

describe("sidebar Appointments badge", () => {
  it("SB1. no hard-coded number: without a live count there is no badge", () => {
    render(<NavList pathname="/" />);
    expect(badge()).toBeNull();
    expect(appointmentsLink()).toHaveTextContent(/^▦Appointments$/);
  });

  it("SB2. shows this clinic's appointments today, with an accessible label", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SAMPLE_DAY_9AM);
    render(<DemoDataProvider><SidebarNav clinic={DEMO_CLINIC} /></DemoDataProvider>);
    expect(badge()).toHaveTextContent("4 today");
    expect(appointmentsLink()).toHaveAccessibleName(/Appointments\s*4\s*today/);
  });

  it("SB3. follows the live data: cancelling one of today's visits lowers it", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SAMPLE_DAY_9AM);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <DemoDataProvider><SidebarNav clinic={DEMO_CLINIC} />{children}</DemoDataProvider>
    );
    const { result } = renderHook(() => useAppointments(DEMO_CLINIC.id), { wrapper });
    const todays = result.current.appointments.filter((a) => a.reason === "Headaches")[0]; // 15:00 today, scheduled
    act(() => { expect(result.current.changeStatus(todays.id, "cancelled").ok).toBe(true); });
    expect(badge()).toHaveTextContent("3 today");
  });

  it("SB4. a day with no appointments shows no badge (not a 0)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-04T09:00:00.000Z")); // a Friday: no sample visits
    render(<DemoDataProvider><SidebarNav clinic={DEMO_CLINIC} /></DemoDataProvider>);
    expect(badge()).toBeNull();
  });

  it("SB5. clinic-scoped: each clinic's badge counts only its own appointments", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-03-12T16:00:00.000Z")); // 12 Mar 2030: Clinic B has 2 visits, Clinic A none
    const { unmount } = render(<DemoDataProvider {...BOTH_CLINICS}><SidebarNav clinic={SECOND_DEMO_CLINIC} /></DemoDataProvider>);
    expect(badge()).toHaveTextContent("2 today");
    unmount();
    render(<DemoDataProvider {...BOTH_CLINICS}><SidebarNav clinic={DEMO_CLINIC} /></DemoDataProvider>);
    expect(badge()).toBeNull();
  });

  it("SB6. the server render has no badge, so it can't disagree with the browser", () => {
    const html = renderToString(<DemoDataProvider><SidebarNav clinic={DEMO_CLINIC} /></DemoDataProvider>);
    expect(html).toContain("Appointments");
    expect(html).not.toContain("nav-count");
  });
});
