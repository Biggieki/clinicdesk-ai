import { getInitials } from "@/features/patients/utils";
import { EMPLOYMENT_TYPE_LABELS, type StaffMember } from "../types";
import { StaffStatusPill } from "./staff-status-pill";

interface StaffTableProps {
  staff: readonly StaffMember[];
  onView: (member: StaffMember) => void;
  onEdit: (member: StaffMember) => void;
  onToggleActive: (member: StaffMember) => void;
  onDelete: (member: StaffMember) => void;
}

/** A real <table>, styled by the shared `.data-table` rules (stacked cards on small screens). */
export function StaffTable({ staff, onView, onEdit, onToggleActive, onDelete }: StaffTableProps) {
  return (
    <div className="table-wrap">
      <table className="data-table" role="table">
        <caption className="visually-hidden">Staff</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Staff member</th>
            <th scope="col" role="columnheader">Department</th>
            <th scope="col" role="columnheader">Contact</th>
            <th scope="col" role="columnheader">Employment</th>
            <th scope="col" role="columnheader">Status</th>
            <th scope="col" role="columnheader">Actions</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {staff.map((member) => {
            const name = member.fullName;
            const isInactive = member.employmentStatus === "inactive";
            return (
              <tr key={member.id} role="row">
                <th scope="row" role="rowheader" className="cell-name">
                  <span className="name-cell">
                    <span className="avatar staff-avatar" aria-hidden="true">{getInitials(name)}</span>
                    <span className="cell-stack">
                      <strong>{name}</strong>
                      <small>{member.jobTitle}</small>
                    </span>
                  </span>
                </th>
                <td role="cell" data-label="Department">{member.department}</td>
                <td role="cell" data-label="Contact">
                  <span className="cell-stack">
                    <strong className="cell-email">{member.email}</strong>
                    <small>{member.phone}</small>
                  </span>
                </td>
                <td role="cell" data-label="Employment">{EMPLOYMENT_TYPE_LABELS[member.employmentType]}</td>
                <td role="cell" data-label="Status"><StaffStatusPill status={member.employmentStatus} /></td>
                <td role="cell" data-label="Actions" className="cell-actions">
                  <div className="row-actions">
                    <button type="button" className="row-action" onClick={() => onView(member)} aria-label={`View ${name}`}>View</button>
                    <button type="button" className="row-action" onClick={() => onEdit(member)} aria-label={`Edit ${name}`}>Edit</button>
                    <button
                      type="button" className={`row-action${isInactive ? "" : " row-action-danger"}`}
                      onClick={() => onToggleActive(member)} aria-label={`${isInactive ? "Reactivate" : "Deactivate"} ${name}`}
                    >
                      {isInactive ? "Reactivate" : "Deactivate"}
                    </button>
                    <button type="button" className="row-action row-action-danger" onClick={() => onDelete(member)} aria-label={`Delete ${name}`}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
