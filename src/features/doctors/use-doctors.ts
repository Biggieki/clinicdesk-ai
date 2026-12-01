import { useMemo } from "react";
import { useDemoData } from "@/lib/demo-store/demo-data-provider";
import type { Doctor } from "./types";

/**
 * Doctors of ONE clinic, sorted by name. Read-only in the demo.
 * Database phase: this hook is the only thing that changes.
 */
export function useDoctors(clinicId: string): Doctor[] {
  const { allDoctors } = useDemoData();
  return useMemo(
    () =>
      allDoctors
        .filter((doctor) => doctor.clinicId === clinicId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [allDoctors, clinicId],
  );
}
