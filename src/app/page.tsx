import Link from "next/link";
import { AppShell } from "@/components/app-shell/app-shell";
import { getCurrentClinic } from "@/lib/tenant/current-clinic";
import {
  DashboardDate,
  DashboardRecentPatients,
  DashboardSchedule,
  DashboardStats,
} from "@/features/dashboard/components/dashboard-overview";
import { DashboardTeamPanel } from "@/features/team/components/dashboard-team";
import "@/components/ui/ui.css";
import "@/features/team/team.css";

/**
 * Overview dashboard. A Server Component frame; every number, name and list
 * comes from the shared demo store through small Client Components
 * (src/features/dashboard), so nothing here is hard-coded sample text.
 */
export default function Home() {
  const clinic = getCurrentClinic();

  return (
    <AppShell section="Overview">
      <section className="welcome-section">
        <div>
          <p className="eyebrow"><DashboardDate clinic={clinic} /></p>
          <h2>Your clinic, <span>in focus.</span></h2>
          <p className="welcome-subtitle">
            Here&apos;s what is happening across your clinic today. Sample data only: changes reset when you reload.
          </p>
        </div>
        <Link href="/appointments?new=1" className="primary-button">＋ <span>New appointment</span></Link>
      </section>

      <DashboardStats clinic={clinic} />

      <DashboardSchedule clinic={clinic} />

      <DashboardTeamPanel />

      <DashboardRecentPatients clinic={clinic} />

      <footer className="footer">
        <span>© 2026 ClinicDesk AI</span>
        <span>Designed for better healthcare operations <b>✧</b></span>
      </footer>
    </AppShell>
  );
}
