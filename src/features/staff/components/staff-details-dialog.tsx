"use client";

import type { ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { formatDate } from "@/lib/datetime";
import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import { EMPLOYMENT_TYPE_LABELS, type StaffMember } from "../types";
import { StaffStatusPill } from "./staff-status-pill";

function Detail({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd>{children || <span className="not-provided">Not provided</span>}</dd>
    </div>
  );
}

interface StaffDetailsDialogProps {
  member: StaffMember | null;
  settings: ClinicSettings;
  onEdit: (member: StaffMember) => void;
  onClose: () => void;
}

export function StaffDetailsDialog({ member, settings, onEdit, onClose }: StaffDetailsDialogProps) {
  return (
    <Dialog open={member !== null} title={member?.fullName ?? "Staff profile"} onClose={onClose}>
      {member && (
        <dl className="detail-list">
          <Detail label="Status"><StaffStatusPill status={member.employmentStatus} /></Detail>
          <Detail label="Job title">{member.jobTitle}</Detail>
          <Detail label="Department">{member.department}</Detail>
          <Detail label="Employment">{EMPLOYMENT_TYPE_LABELS[member.employmentType]}</Detail>
          <Detail label="Start date">{member.startDate && formatDate(member.startDate, settings)}</Detail>
          <Detail label="Email">{member.email}</Detail>
          <Detail label="Phone number">{member.phone}</Detail>
        </dl>
      )}
      <div className="dialog-actions">
        {member && <button type="button" className="btn-secondary" onClick={() => onEdit(member)}>Edit</button>}
        <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}
