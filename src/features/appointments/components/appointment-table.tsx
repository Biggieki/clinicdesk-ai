import { addMinutes, formatTime, formatTimestamp } from "@/lib/datetime";
import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import { getInitials } from "@/features/patients/utils";
import { APPOINTMENT_STATUSES, APPOINTMENT_STATUS_LABELS, type AppointmentStatus } from "../types";
import type { AppointmentRow } from "../utils";

interface AppointmentTableProps {
  rows: readonly AppointmentRow[];
  settings: ClinicSettings;
  onEdit: (row: AppointmentRow) => void;
  onCancel: (row: AppointmentRow) => void;
  onStatusChange: (row: AppointmentRow, status: AppointmentStatus) => void;
}

/** Only appointments that are still pending can be cancelled. */
const CANCELLABLE: readonly AppointmentStatus[] = ["scheduled", "confirmed"];

/**
 * A real <table>, styled by the shared `.data-table` rules in ui.css, which
 * turn each row into a stacked card on small screens. ARIA roles are written
 * out so table semantics survive that CSS change, and each cell carries a
 * data-label that CSS shows as the card's field label.
 */
export function AppointmentTable({ rows, settings, onEdit, onCancel, onStatusChange }: AppointmentTableProps) {
  return (
    <div className="table-wrap">
      <table className="data-table" role="table">
        <caption className="visually-hidden">Appointments</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Patient</th>
            <th scope="col" role="columnheader">Doctor</th>
            <th scope="col" role="columnheader">Date</th>
            <th scope="col" role="columnheader">Time</th>
            <th scope="col" role="columnheader">Status</th>
            <th scope="col" role="columnheader">Actions</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => {
            const { appointment, patient, doctor } = row;
            const patientName = patient?.fullName ?? "Unknown patient";
            const date = formatTimestamp(appointment.startsAt, settings);
            const start = formatTime(appointment.startsAt, settings);
            const end = formatTime(addMinutes(appointment.startsAt, appointment.durationMinutes), settings);

            return (
              <tr key={appointment.id} role="row">
                <th scope="row" role="rowheader" className="cell-name">
                  <span className="name-cell">
                    <span className="avatar patient-avatar" aria-hidden="true">
                      {patient ? getInitials(patient.fullName) : "?"}
                    </span>
                    <span className="patient-info">
                      <strong>{patientName}</strong>
                      <small>{patient?.patientNumber ?? "—"}</small>
                    </span>
                  </span>
                </th>
                <td role="cell" data-label="Doctor">
                  <span className="cell-stack">
                    <strong>{doctor?.fullName ?? "Unknown doctor"}</strong>
                    {doctor && (
                      <small>
                        {doctor.specialty}
                        {doctor.status === "inactive" && " · Inactive doctor"}
                      </small>
                    )}
                  </span>
                </td>
                <td role="cell" data-label="Date">{date}</td>
                <td role="cell" data-label="Time" className="cell-time">
                  {start} – {end}
                </td>
                <td role="cell" data-label="Status">
                  <select
                    className={`status-select appt-${appointment.status}`}
                    value={appointment.status}
                    aria-label={`Status of ${patientName}'s appointment on ${date} at ${start}`}
                    onChange={(event) => onStatusChange(row, event.target.value as AppointmentStatus)}
                  >
                    {APPOINTMENT_STATUSES.map((status) => (
                      <option key={status} value={status}>{APPOINTMENT_STATUS_LABELS[status]}</option>
                    ))}
                  </select>
                </td>
                <td role="cell" data-label="Actions" className="cell-actions">
                  <div className="row-actions">
                    <button
                      type="button" className="row-action" onClick={() => onEdit(row)}
                      aria-label={`Edit ${patientName}'s appointment on ${date} at ${start}`}
                    >
                      Edit
                    </button>
                    {CANCELLABLE.includes(appointment.status) && (
                      <button
                        type="button" className="row-action row-action-danger" onClick={() => onCancel(row)}
                        aria-label={`Cancel ${patientName}'s appointment on ${date} at ${start}`}
                      >
                        Cancel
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
