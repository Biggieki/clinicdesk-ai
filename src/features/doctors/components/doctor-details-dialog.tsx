"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import { AVAILABILITY_LABELS, DOCTOR_STATUS_LABELS, type Doctor } from "../types";
import type { DoctorAppointmentSummary } from "../use-doctors";
import { formatWorkingDays, formatWorkingHours } from "../utils";
import { DoctorStatusPill } from "./doctor-status-pill";

function Detail({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd>{children || children === 0 ? children : <span className="not-provided">Not provided</span>}</dd>
    </div>
  );
}

interface DoctorDetailsDialogProps {
  /** null = closed. */
  doctor: Doctor | null;
  summary: DoctorAppointmentSummary | null;
  settings: ClinicSettings;
  onEdit: (doctor: Doctor) => void;
  onClose: () => void;
}

/** Read-only doctor profile, with a summary of their appointments and a link to them. */
export function DoctorDetailsDialog({ doctor, summary, settings, onEdit, onClose }: DoctorDetailsDialogProps) {
  return (
    <Dialog open={doctor !== null} title={doctor?.fullName ?? "Doctor profile"} onClose={onClose}>
      {doctor && (
        <dl className="detail-list">
          <Detail label="Status"><DoctorStatusPill doctor={doctor} /></Detail>
          <Detail label="Specialisation">{doctor.specialty}</Detail>
          <Detail label="Licence number">{doctor.licenseNumber}</Detail>
          <Detail label="Qualifications">{doctor.qualifications}</Detail>
          <Detail label="Experience">
            {doctor.yearsOfExperience !== null && `${doctor.yearsOfExperience} ${doctor.yearsOfExperience === 1 ? "year" : "years"}`}
          </Detail>
          <Detail label="Email">{doctor.email}</Detail>
          <Detail label="Phone number">{doctor.phone}</Detail>
          <Detail label="Working days">{formatWorkingDays(doctor.workingDays)}</Detail>
          <Detail label="Working hours">{formatWorkingHours(doctor, settings)} ({settings.timeZone})</Detail>
          <Detail label="Record">
            {DOCTOR_STATUS_LABELS[doctor.status]} · {AVAILABILITY_LABELS[doctor.availability]}
          </Detail>
          {summary && (
            <Detail label="Appointments">
              {summary.upcoming} upcoming · {summary.byStatus.completed} completed · {summary.byStatus.no_show} no-show ·{" "}
              {summary.byStatus.cancelled} cancelled
            </Detail>
          )}
        </dl>
      )}
      <div className="dialog-actions">
        {doctor && summary && summary.total > 0 && (
          <Link href={`/appointments?doctor=${encodeURIComponent(doctor.id)}`} className="btn-secondary">
            View appointments
          </Link>
        )}
        {doctor && (
          <button type="button" className="btn-secondary" onClick={() => onEdit(doctor)}>Edit</button>
        )}
        <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}
