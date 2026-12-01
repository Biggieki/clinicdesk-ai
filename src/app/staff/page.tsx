import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell/app-shell";
import { StaffManager } from "@/features/staff/components/staff-manager";
import { getCurrentClinic } from "@/lib/tenant/current-clinic";
import "@/components/ui/ui.css";
import "@/features/team/team.css";

export const metadata: Metadata = { title: "Staff" };

/**
 * Server Component: renders the dashboard frame and hands everything
 * interactive to <StaffManager />, the one Client Component boundary.
 */
export default function StaffPage() {
  const clinic = getCurrentClinic();

  return (
    <AppShell section="Staff">
      <Link href="/" className="back-link">← Back to dashboard</Link>
      <StaffManager clinic={clinic} />
    </AppShell>
  );
}
