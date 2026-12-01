import { StatusPill } from "@/components/ui/status-pill";
import { EMPLOYMENT_STATUS_LABELS, type EmploymentStatus } from "../types";

export function StaffStatusPill({ status }: { status: EmploymentStatus }) {
  return <StatusPill variant={status} label={EMPLOYMENT_STATUS_LABELS[status]} />;
}
