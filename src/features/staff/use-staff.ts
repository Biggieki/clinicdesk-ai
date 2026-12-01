import { useCallback, useMemo } from "react";
import { useDemoData } from "@/lib/demo-store/demo-data-provider";
import { createId } from "@/lib/ids";
import type { EmploymentStatus, StaffError, StaffInput, StaffMember } from "./types";
import { findStaffEmailDuplicate } from "./validation";

export type StaffResult = { ok: true; member: StaffMember } | { ok: false; error: StaffError };

/**
 * Staff profiles of ONE clinic, sorted by name.
 *
 * DEMO ONLY: records live in the shared demo store (React state), so they are
 * NOT saved anywhere. See src/lib/demo-store/demo-data-provider.tsx.
 *
 * Staff are not linked to appointments, so deleting one can't break any
 * other record. The page still suggests marking people Inactive instead, so
 * the clinic keeps a record of who worked there.
 * Database phase: this hook is the only thing that changes.
 */
export function useStaff(clinicId: string) {
  const { allStaff, setAllStaff } = useDemoData();

  const staff = useMemo(
    () =>
      allStaff
        .filter((member) => member.clinicId === clinicId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [allStaff, clinicId],
  );

  const addStaff = useCallback(
    (input: StaffInput): StaffResult => {
      const duplicate = findStaffEmailDuplicate(staff, input.email);
      if (duplicate) return { ok: false, error: duplicate };
      const member: StaffMember = { ...input, id: createId(), clinicId };
      setAllStaff((current) => [...current, member]);
      return { ok: true, member };
    },
    [clinicId, setAllStaff, staff],
  );

  const updateStaff = useCallback(
    (id: string, input: StaffInput): StaffResult => {
      const existing = staff.find((member) => member.id === id);
      if (!existing) return { ok: false, error: { code: "staff.notFound" } };
      const duplicate = findStaffEmailDuplicate(staff, input.email, id);
      if (duplicate) return { ok: false, error: duplicate };
      const updated: StaffMember = { ...existing, ...input };
      setAllStaff((current) => current.map((member) => (member.id === id && member.clinicId === clinicId ? updated : member)));
      return { ok: true, member: updated };
    },
    [clinicId, setAllStaff, staff],
  );

  /** Deactivate / reactivate (or put on leave) without opening the form. */
  const setEmploymentStatus = useCallback(
    (id: string, employmentStatus: EmploymentStatus): StaffResult => {
      const existing = staff.find((member) => member.id === id);
      if (!existing) return { ok: false, error: { code: "staff.notFound" } };
      const updated: StaffMember = { ...existing, employmentStatus };
      setAllStaff((current) => current.map((member) => (member.id === id && member.clinicId === clinicId ? updated : member)));
      return { ok: true, member: updated };
    },
    [clinicId, setAllStaff, staff],
  );

  const deleteStaff = useCallback(
    (id: string): StaffResult => {
      const existing = staff.find((member) => member.id === id);
      if (!existing) return { ok: false, error: { code: "staff.notFound" } };
      setAllStaff((current) => current.filter((member) => !(member.id === id && member.clinicId === clinicId)));
      return { ok: true, member: existing };
    },
    [clinicId, setAllStaff, staff],
  );

  return { staff, addStaff, updateStaff, setEmploymentStatus, deleteStaff };
}
