"use client";

import Link from "next/link";
import { getCurrentClinic } from "@/lib/tenant/current-clinic";
import { DoctorStatusPill } from "@/features/doctors/components/doctor-status-pill";
import { useDoctors } from "@/features/doctors/use-doctors";
import { formatSchedule, getDoctorInitials } from "@/features/doctors/utils";
import { isBookable } from "@/features/appointments/scheduling";
import { useStaff } from "@/features/staff/use-staff";

/**
 * Live dashboard pieces that read the shared demo store. They are small
 * Client Components so the rest of the dashboard stays a Server Component.
 * Nothing here depends on today's date, so the server render and the
 * browser render always match.
 */

/** Value of the "Available Doctors" stat card: active doctors who are not on leave. */
export function AvailableDoctorsCount() {
  const doctors = useDoctors(getCurrentClinic().id);
  return <>{doctors.filter(isBookable).length}</>;
}

const MAX_DOCTORS_SHOWN = 5;

/** "Care team" panel: who can be booked, plus a staff summary, with links to both pages. */
export function DashboardTeamPanel() {
  const clinic = getCurrentClinic();
  const doctors = useDoctors(clinic.id);
  const { staff } = useStaff(clinic.id);

  const activeDoctors = doctors.filter((doctor) => doctor.status === "active");
  const shown = activeDoctors.slice(0, MAX_DOCTORS_SHOWN);
  const activeStaff = staff.filter((member) => member.employmentStatus === "active");
  const byDepartment = [...new Set(activeStaff.map((member) => member.department))]
    .sort((a, b) => a.localeCompare(b))
    .map((department) => ({ department, count: activeStaff.filter((m) => m.department === department).length }));

  return (
    <section className="overview-grid team-overview" aria-label="Care team">
      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">CARE TEAM</p>
            <h3>Doctors</h3>
            <p className="panel-subtitle">
              {activeDoctors.filter((d) => d.availability === "available").length} available ·{" "}
              {activeDoctors.filter((d) => d.availability === "on_leave").length} on leave
            </p>
          </div>
          <Link href="/doctors" className="text-button">All doctors ↗</Link>
        </div>
        {shown.length > 0 ? (
          <div className="recent-list">
            {shown.map((doctor) => (
              <div className="recent-row" key={doctor.id}>
                <div className="avatar doctor-avatar" aria-hidden="true">{getDoctorInitials(doctor.fullName)}</div>
                <div className="patient-info">
                  <strong>{doctor.fullName}</strong>
                  <small>{doctor.specialty} · {formatSchedule(doctor, clinic.settings)}</small>
                </div>
                <span className="team-pill"><DoctorStatusPill doctor={doctor} /></span>
              </div>
            ))}
          </div>
        ) : (
          <p className="team-empty">No active doctors yet. <Link href="/doctors">Add a doctor</Link> to start booking.</p>
        )}
        {activeDoctors.length > MAX_DOCTORS_SHOWN && (
          <p className="team-more">and {activeDoctors.length - MAX_DOCTORS_SHOWN} more</p>
        )}
      </article>

      <article className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">CLINIC STAFF</p>
            <h3>Staff on the team</h3>
            <p className="panel-subtitle">{activeStaff.length} active of {staff.length} profiles</p>
          </div>
          <Link href="/staff" className="text-button">All staff ↗</Link>
        </div>
        {byDepartment.length > 0 ? (
          <ul className="team-departments">
            {byDepartment.map(({ department, count }) => (
              <li key={department}>
                <span>{department}</span>
                <strong>{count}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="team-empty">No active staff yet. <Link href="/staff">Add a staff member</Link>.</p>
        )}
      </article>
    </section>
  );
}
