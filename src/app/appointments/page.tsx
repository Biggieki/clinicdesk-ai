import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell/app-shell";
import { AppointmentsManager } from "@/features/appointments/components/appointments-manager";
import { getCurrentClinic } from "@/lib/tenant/current-clinic";
import "@/components/ui/ui.css";
import "@/features/appointments/appointments.css";

export const metadata: Metadata = { title: "Appointments" };

/**
 * Server Component: renders the dashboard frame and hands everything
 * interactive to <AppointmentsManager />, the one Client Component boundary.
 */
export default function AppointmentsPage() {
  const clinic = getCurrentClinic();

  return (
    <AppShell section="Appointments">
      <Link href="/" className="back-link">← Back to dashboard</Link>
      <AppointmentsManager clinic={clinic} />
    </AppShell>
  );
}
