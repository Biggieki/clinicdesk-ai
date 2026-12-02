"use client";

import Link from "next/link";
import { formatLongDate, formatTime, formatTimestamp } from "@/lib/datetime";
import type { Clinic } from "@/lib/tenant/current-clinic";
import { useClinicToday } from "@/lib/use-clinic-today";
import { useAppointments } from "@/features/appointments/use-appointments";
import { APPOINTMENT_STATUS_LABELS, type Appointment, type AppointmentStatus } from "@/features/appointments/types";
import { isBookable } from "@/features/appointments/scheduling";
import { useDoctors } from "@/features/doctors/use-doctors";
import { usePatients } from "@/features/patients/use-patients";
import { getInitials, isArchived } from "@/features/patients/utils";
import { appointmentsOn, recentPatients, summarizeDay, upcomingFrom } from "../summary";

/**
 * Live pieces of the Overview dashboard. Every number and name comes from the
 * shared demo store through the data hooks (nothing is hard-coded), filtered
 * to ONE clinic and computed in that clinic's time zone.
 *
 * Anything that depends on "today" shows a placeholder during the server
 * render and fills in once the page is running in the browser (see
 * useClinicToday), so the server HTML always matches the first browser render.
 */

const PLACEHOLDER = "–";
const MAX_ROWS = 4;

/** The dashboard's existing pill colours: confirmed (green), pending (amber), active, inactive. */
const STATUS_PILL: Record<AppointmentStatus, string> = {
  scheduled: "pending",
  confirmed: "confirmed",
  completed: "active",
  no_show: "inactive",
  cancelled: "inactive",
};

/** Upper-cases using the clinic language's rules (Turkish "i" -> "İ"); a bad locale falls back. */
function upperCase(text: string, locale: string): string {
  try {
    return text.toLocaleUpperCase(locale);
  } catch {
    return text.toUpperCase();
  }
}

/** "WEDNESDAY, DECEMBER 2, 2026" above the greeting, in the clinic's time zone and language. */
export function DashboardDate({ clinic }: { clinic: Clinic }) {
  const today = useClinicToday(clinic.settings.timeZone);
  return <>{today ? upperCase(formatLongDate(today, clinic.settings), clinic.settings.locale) : "TODAY"}</>;
}

/** The four statistic cards. */
export function DashboardStats({ clinic }: { clinic: Clinic }) {
  const { settings } = clinic;
  const today = useClinicToday(settings.timeZone);
  const { patients } = usePatients(clinic.id);
  const { appointments } = useAppointments(clinic.id, settings.timeZone);
  const doctors = useDoctors(clinic.id);

  const stats = [
    {
      label: "Total Patients",
      value: String(patients.filter((patient) => !isArchived(patient)).length),
      note: "Not archived",
      icon: "♙",
      tone: "mint",
    },
    {
      label: "Appointments Today",
      value: today ? String(appointmentsOn(appointments, today, settings.timeZone).length) : PLACEHOLDER,
      note: "Not cancelled",
      icon: "▦",
      tone: "purple",
    },
    {
      label: "Available Doctors",
      value: String(doctors.filter(isBookable).length),
      note: "Can be booked",
      icon: "✚",
      tone: "coral",
    },
    {
      label: "Upcoming Visits",
      value: today ? String(upcomingFrom(appointments, today, settings.timeZone).length) : PLACEHOLDER,
      note: "Scheduled or confirmed, from today",
      icon: "◷",
      tone: "blue",
    },
  ];

  return (
    <section className="stats-grid" aria-label="Clinic statistics">
      {stats.map((stat, i) => (
        <article key={stat.label} className={`stat-card tone-${stat.tone}`} style={{ animationDelay: `${i * 100}ms` }}>
          <div className="stat-top">
            <span>{stat.label}</span>
            <div className="stat-icon" aria-hidden="true">{stat.icon}</div>
          </div>
          <div className="stat-value">{stat.value}</div>
          <div className="stat-bottom">
            <span className="stat-change">{stat.note}</span>
            <span className="stat-period">Sample data</span>
          </div>
          <div className="card-decoration" />
        </article>
      ))}
    </section>
  );
}

/** One appointment line: time, patient, doctor and reason, status. */
function AppointmentLine({
  appointment, clinic, showDate, index, patientName, doctorName,
}: {
  appointment: Appointment;
  clinic: Clinic;
  showDate: boolean;
  index: number;
  patientName: string;
  doctorName: string;
}) {
  const when = formatTime(appointment.startsAt, clinic.settings);
  return (
    <div className="appointment-row" style={{ animationDelay: `${index * 100 + 300}ms` }}>
      <div className="time-block">
        {showDate ? <>{formatTimestamp(appointment.startsAt, clinic.settings)}<br /></> : null}
        {when}
      </div>
      <div className="avatar patient-avatar" aria-hidden="true">{getInitials(patientName)}</div>
      <div className="patient-info">
        <strong>{patientName}</strong>
        <small>{doctorName}{appointment.reason ? ` · ${appointment.reason}` : ""}</small>
      </div>
      <span className={`status ${STATUS_PILL[appointment.status]}`}>
        <i /> {APPOINTMENT_STATUS_LABELS[appointment.status]}
      </span>
    </div>
  );
}

/** "Today's appointments" and "Daily activity" panels. */
export function DashboardSchedule({ clinic }: { clinic: Clinic }) {
  const { settings } = clinic;
  const today = useClinicToday(settings.timeZone);
  const { appointments } = useAppointments(clinic.id, settings.timeZone);
  const { patients } = usePatients(clinic.id);
  const doctors = useDoctors(clinic.id);

  const todays = today ? appointmentsOn(appointments, today, settings.timeZone) : [];
  // With nothing today, show what is coming next instead of an empty panel.
  const showingUpcoming = today !== null && todays.length === 0;
  const rows = (showingUpcoming ? upcomingFrom(appointments, today, settings.timeZone) : todays).slice(0, MAX_ROWS);
  const day = today ? summarizeDay(appointments, today, settings.timeZone) : null;

  const patientName = (id: string) => patients.find((p) => p.id === id)?.fullName ?? "Unknown patient";
  const doctorName = (id: string) => doctors.find((d) => d.id === id)?.fullName ?? "Unknown doctor";

  return (
    <section className="overview-grid">
      <article className="panel appointment-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">YOUR SCHEDULE</p>
            <h3>{showingUpcoming ? "Next appointments" : "Today's appointments"}</h3>
            <p className="panel-subtitle">
              {showingUpcoming
                ? "Nothing is booked for today. These are the next visits."
                : `Times are in the clinic's time zone (${settings.timeZone}).`}
            </p>
          </div>
          <Link href="/appointments" className="text-button">View schedule ↗</Link>
        </div>

        <div className="appointment-list">
          {today === null ? (
            <p className="panel-subtitle">Loading today&apos;s schedule…</p>
          ) : rows.length > 0 ? (
            rows.map((appointment, i) => (
              <AppointmentLine
                key={appointment.id}
                appointment={appointment}
                clinic={clinic}
                showDate={showingUpcoming}
                index={i}
                patientName={patientName(appointment.patientId)}
                doctorName={doctorName(appointment.doctorId)}
              />
            ))
          ) : (
            <p className="panel-subtitle">
              No upcoming appointments. <Link href="/appointments?new=1">Book one</Link>.
            </p>
          )}
          {!showingUpcoming && todays.length > MAX_ROWS && (
            <p className="panel-subtitle">and {todays.length - MAX_ROWS} more today</p>
          )}
        </div>
      </article>

      <article className="panel activity-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">CLINIC PULSE</p>
            <h3>Daily activity</h3>
          </div>
          <span className="today-tag">Today</span>
        </div>
        <div className="activity-number">{day ? day.completedPercent : PLACEHOLDER}<span>%</span></div>
        <p className="activity-description">Of today&apos;s booked visits completed</p>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${day?.completedPercent ?? 0}%` }} />
        </div>
        <div className="progress-labels">
          <span>{day ? day.completed : PLACEHOLDER} completed</span>
          <span>{day ? day.booked : PLACEHOLDER} booked today</span>
        </div>
        <div className="activity-divider" />
        <div className="activity-stat">
          <div className="activity-symbol mint-symbol" aria-hidden="true">✓</div>
          <div><strong>{day ? day.completed : PLACEHOLDER} completed</strong><small>Patient visits finished</small></div>
        </div>
        <div className="activity-stat">
          <div className="activity-symbol coral-symbol" aria-hidden="true">◷</div>
          <div><strong>{day ? day.upcoming : PLACEHOLDER} not yet completed</strong><small>Still scheduled or confirmed today</small></div>
        </div>
      </article>
    </section>
  );
}

const RECENT_COUNT = 3;

/** "Recently registered" panel: the newest patient records that are in use. */
export function DashboardRecentPatients({ clinic }: { clinic: Clinic }) {
  const { patients } = usePatients(clinic.id);
  const recent = recentPatients(patients, RECENT_COUNT);

  return (
    <section className="panel recent-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PATIENT DIRECTORY</p>
          <h3>Recently registered</h3>
        </div>
        <Link href="/patients" className="text-button">All patients ↗</Link>
      </div>
      <div className="recent-list">
        {recent.length === 0 && <p className="panel-subtitle">No patients yet.</p>}
        {recent.map((patient) => (
          <div className="recent-row" key={patient.id}>
            <div className="avatar patient-avatar" aria-hidden="true">{getInitials(patient.fullName)}</div>
            <div className="patient-info">
              <strong>{patient.fullName}</strong>
              <small>{patient.patientNumber}</small>
            </div>
            {patient.status === "active" ? (
              <span className="patient-active"><i /> Active</span>
            ) : (
              <span className="status inactive"><i /> Inactive</span>
            )}
            <span className="registered-date">Registered {formatTimestamp(patient.registeredAt, clinic.settings)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
