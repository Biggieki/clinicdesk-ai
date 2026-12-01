import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/app-shell/app-shell";
import { DoctorsManager } from "@/features/doctors/components/doctors-manager";
import { getCurrentClinic } from "@/lib/tenant/current-clinic";
import "@/components/ui/ui.css";
import "@/features/team/team.css";

export const metadata: Metadata = { title: "Doctors" };

/**
 * Server Component: renders the dashboard frame and hands everything
 * interactive to <DoctorsManager />, the one Client Component boundary.
 */
export default function DoctorsPage() {
  const clinic = getCurrentClinic();

  return (
    <AppShell section="Doctors">
      <Link href="/" className="back-link">← Back to dashboard</Link>
      <DoctorsManager clinic={clinic} />
    </AppShell>
  );
}
