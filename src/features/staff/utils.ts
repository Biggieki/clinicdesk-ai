import { matchesSearch } from "@/lib/search";
import type { EmploymentStatus, StaffFormValues, StaffMember } from "./types";

export interface StaffFilters {
  query: string;
  department: string | "all";
  employmentStatus: EmploymentStatus | "all";
}

export const NO_STAFF_FILTERS: StaffFilters = { query: "", department: "all", employmentStatus: "all" };

export function hasActiveStaffFilters(filters: StaffFilters): boolean {
  return filters.query.trim() !== "" || filters.department !== "all" || filters.employmentStatus !== "all";
}

/** Search words match name, job title, department, email or phone digits. */
export function matchesStaffQuery(member: StaffMember, query: string): boolean {
  return matchesSearch(query, [member.fullName, member.jobTitle, member.department, member.email], [member.phone]);
}

export function filterStaff(staff: readonly StaffMember[], filters: StaffFilters): StaffMember[] {
  return staff.filter((member) => {
    if (filters.department !== "all" && member.department !== filters.department) return false;
    if (filters.employmentStatus !== "all" && member.employmentStatus !== filters.employmentStatus) return false;
    return matchesStaffQuery(member, filters.query);
  });
}

/** Drops system-assigned fields to get editable form state. */
export function staffToFormValues(member: StaffMember): StaffFormValues {
  return {
    fullName: member.fullName,
    jobTitle: member.jobTitle,
    department: member.department,
    email: member.email,
    phone: member.phone,
    employmentType: member.employmentType,
    employmentStatus: member.employmentStatus,
    startDate: member.startDate,
  };
}
