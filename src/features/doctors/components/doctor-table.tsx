import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import type { Doctor } from "../types";
import type { DoctorAppointmentSummary } from "../use-doctors";
import { formatWorkingDays, formatWorkingHours, getDoctorInitials } from "../utils";
import { DoctorStatusPill } from "./doctor-status-pill";

interface DoctorTableProps {
  doctors: readonly Doctor[];
  settings: ClinicSettings;
  summaryFor: (doctorId: string) => DoctorAppointmentSummary;
  onView: (doctor: Doctor) => void;
  onEdit: (doctor: Doctor) => void;
  onToggleActive: (doctor: Doctor) => void;
  onDelete: (doctor: Doctor) => void;
}

/**
 * A real <table>, styled by the shared `.data-table` rules in ui.css (rows
 * become stacked cards on small screens). Delete is only offered for a doctor
 * with no appointments at all; everyone else can only be deactivated, so
 * appointment history is never broken.
 */
export function DoctorTable({ doctors, settings, summaryFor, onView, onEdit, onToggleActive, onDelete }: DoctorTableProps) {
  return (
    <div className="table-wrap">
      <table className="data-table" role="table">
        <caption className="visually-hidden">Doctors</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Doctor</th>
            <th scope="col" role="columnheader">Contact</th>
            <th scope="col" role="columnheader">Schedule</th>
            <th scope="col" role="columnheader">Status</th>
            <th scope="col" role="columnheader">Upcoming visits</th>
            <th scope="col" role="columnheader">Actions</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {doctors.map((doctor) => {
            const summary = summaryFor(doctor.id);
            const name = doctor.fullName;
            return (
              <tr key={doctor.id} role="row">
                <th scope="row" role="rowheader" className="cell-name">
                  <span className="name-cell">
                    <span className="avatar doctor-avatar" aria-hidden="true">{getDoctorInitials(name)}</span>
                    <span className="cell-stack">
                      <strong>{name}</strong>
                      <small>{doctor.specialty}</small>
                    </span>
                  </span>
                </th>
                <td role="cell" data-label="Contact">
                  <span className="cell-stack">
                    <strong className="cell-email">{doctor.email}</strong>
                    <small>{doctor.phone}</small>
                  </span>
                </td>
                <td role="cell" data-label="Schedule">
                  <span className="cell-stack">
                    <strong>{formatWorkingDays(doctor.workingDays)}</strong>
                    <small className="cell-time">{formatWorkingHours(doctor, settings)}</small>
                  </span>
                </td>
                <td role="cell" data-label="Status"><DoctorStatusPill doctor={doctor} /></td>
                <td role="cell" data-label="Upcoming visits" className="cell-number">
                  {summary.upcoming}
                </td>
                <td role="cell" data-label="Actions" className="cell-actions">
                  <div className="row-actions">
                    <button type="button" className="row-action" onClick={() => onView(doctor)} aria-label={`View ${name}`}>
                      View
                    </button>
                    <button type="button" className="row-action" onClick={() => onEdit(doctor)} aria-label={`Edit ${name}`}>
                      Edit
                    </button>
                    {doctor.status === "active" ? (
                      <button type="button" className="row-action row-action-danger" onClick={() => onToggleActive(doctor)} aria-label={`Deactivate ${name}`}>
                        Deactivate
                      </button>
                    ) : (
                      <button type="button" className="row-action" onClick={() => onToggleActive(doctor)} aria-label={`Reactivate ${name}`}>
                        Reactivate
                      </button>
                    )}
                    {summary.total === 0 && (
                      <button type="button" className="row-action row-action-danger" onClick={() => onDelete(doctor)} aria-label={`Delete ${name}`}>
                        Delete
                      </button>
                    )}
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
