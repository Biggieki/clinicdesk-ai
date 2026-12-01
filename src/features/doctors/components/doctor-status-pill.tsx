import { StatusPill } from "@/components/ui/status-pill";
import { AVAILABILITY_LABELS, DOCTOR_STATUS_LABELS, type Doctor } from "../types";

/** One pill for both dimensions: Inactive wins over availability, because an inactive doctor can't be booked at all. */
export function DoctorStatusPill({ doctor }: { doctor: Pick<Doctor, "status" | "availability"> }) {
  if (doctor.status === "inactive") return <StatusPill variant="inactive" label={DOCTOR_STATUS_LABELS.inactive} />;
  if (doctor.availability === "on_leave") return <StatusPill variant="on_leave" label={AVAILABILITY_LABELS.on_leave} />;
  return <StatusPill variant="active" label={AVAILABILITY_LABELS.available} />;
}
