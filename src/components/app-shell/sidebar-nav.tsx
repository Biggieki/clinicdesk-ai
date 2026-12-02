"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Clinic } from "@/lib/tenant/current-clinic";
import { useClinicToday } from "@/lib/use-clinic-today";
import { useAppointments } from "@/features/appointments/use-appointments";
import { appointmentsOn } from "@/features/dashboard/summary";

interface NavItem {
  icon: string;
  label: string;
  /** Pages that don't exist yet have no href and render as inert placeholders. */
  href?: string;
  /** Shows the live "appointments today" badge (see SidebarNav). */
  showsTodayCount?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { icon: "◈", label: "Overview", href: "/" },
  { icon: "♙", label: "Patients", href: "/patients" },
  { icon: "▦", label: "Appointments", href: "/appointments", showsTodayCount: true },
  { icon: "✚", label: "Doctors", href: "/doctors" },
  { icon: "◎", label: "Staff", href: "/staff" },
  { icon: "▤", label: "Medical Records" },
  { icon: "▧", label: "Analytics" },
];

function isActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface NavListProps {
  /** null = nothing highlighted. */
  pathname: string | null;
  /**
   * This clinic's appointments today (clinic time, not cancelled), shown as the
   * Appointments badge. null or 0 = no badge (e.g. during the server render).
   */
  appointmentsToday?: number | null;
}

/** Pure rendering of the nav. */
export function NavList({ pathname, appointmentsToday = null }: NavListProps) {
  return (
    <nav className="navigation" aria-label="Main">
      {NAV_ITEMS.map((item) => {
        const content = (
          <>
            <span className="nav-icon">{item.icon}</span>
            {item.label}
            {item.showsTodayCount && appointmentsToday !== null && appointmentsToday > 0 && (
              <span className="nav-count" title="Appointments today (not cancelled)">
                {appointmentsToday}
                <span className="visually-hidden"> today</span>
              </span>
            )}
          </>
        );

        if (!item.href) {
          return (
            <a href="#" key={item.label} className="nav-link">
              {content}
            </a>
          );
        }

        const active = isActive(pathname, item.href);
        return (
          <Link
            href={item.href}
            key={item.label}
            className={`nav-link${active ? " active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Client component because the active link depends on the current URL, and the
 * Appointments badge on live demo data.
 *
 * The badge is the same number as the dashboard's "Appointments Today" card:
 * this clinic's appointments on today's date at the clinic, cancelled ones left
 * out. "Today" is only known in the browser (useClinicToday returns null on the
 * server), so the badge appears after the page loads and the server HTML
 * always matches the first browser render.
 *
 * With Cache Components, the URL of a dynamic route (/patients/[id]) is
 * request-time data, so AppShell renders this inside <Suspense> with an
 * un-highlighted, badge-less <NavList> as the fallback.
 */
export function SidebarNav({ clinic }: { clinic: Clinic }) {
  const pathname = usePathname();
  const { timeZone } = clinic.settings;
  const today = useClinicToday(timeZone);
  const { appointments } = useAppointments(clinic.id, timeZone);
  const appointmentsToday = today === null ? null : appointmentsOn(appointments, today, timeZone).length;
  return <NavList pathname={pathname} appointmentsToday={appointmentsToday} />;
}
