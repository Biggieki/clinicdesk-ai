import { STATUS_LABELS, type PatientStatus } from "../types";

/**
 * Reuses the dashboard's `.status` pill; the active/inactive colours live in ui.css.
 * An archived record shows "Archived" (styled like Inactive) whatever its status was.
 */
export function StatusBadge({ status, archived = false }: { status: PatientStatus; archived?: boolean }) {
  if (archived) {
    return (
      <span className="status inactive">
        <i /> Archived
      </span>
    );
  }
  return (
    <span className={`status ${status}`}>
      <i /> {STATUS_LABELS[status]}
    </span>
  );
}
