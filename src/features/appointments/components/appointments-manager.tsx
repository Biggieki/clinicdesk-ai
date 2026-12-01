"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NoticeBanner } from "@/components/ui/notice-banner";
import { formatTime, formatTimestamp, todayInTimeZone } from "@/lib/datetime";
import type { Clinic } from "@/lib/tenant/current-clinic";
import { useDoctors } from "@/features/doctors/use-doctors";
import { usePatients } from "@/features/patients/use-patients";
import { useAppointments } from "../use-appointments";
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS_LABELS,
  EMPTY_APPOINTMENT_FORM,
  type AppointmentDetails,
  type AppointmentError,
  type AppointmentStatus,
} from "../types";
import {
  NO_FILTERS,
  appointmentToFormValues,
  buildRows,
  filterRows,
  hasActiveFilters,
  type AppointmentFilters,
  type AppointmentRow,
} from "../utils";
import { getAppointmentErrorMessage } from "../validation-messages";
import { AppointmentForm } from "./appointment-form";
import { AppointmentTable } from "./appointment-table";

/** Which form (if any) is open. `null` means the form is closed. */
type FormState = { mode: "create" } | { mode: "edit"; appointmentId: string } | null;

interface Notice {
  message: string;
  tone: "success" | "error";
  /** Changes on every notice so identical messages still restart the timer. */
  key: number;
}

const NOTICE_DURATION_MS = 6000;

/**
 * The Appointments page: header, statistics, search and filters, table, form
 * and dialogs. Like PatientsManager it is the only component that owns UI
 * state; children are presentational. Data comes from the useAppointments,
 * usePatients and useDoctors hooks, which read the shared demo store.
 */
export function AppointmentsManager({ clinic }: { clinic: Clinic }) {
  const { settings } = clinic;
  const { appointments, addAppointment, updateAppointment, changeStatus } = useAppointments(clinic.id, settings.timeZone);
  const { patients } = usePatients(clinic.id);
  const doctors = useDoctors(clinic.id);

  const [filters, setFilters] = useState<AppointmentFilters>(NO_FILTERS);
  const [formState, setFormState] = useState<FormState>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Remember what had focus when the form opened, so closing it puts focus back.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const restoreFocusOnClose = useRef(false);
  const newButtonRef = useRef<HTMLButtonElement>(null);

  // Runs after the form has actually unmounted, so focus can't be stolen back
  // from a form that was reopened in the meantime.
  useEffect(() => {
    if (formState !== null || !restoreFocusOnClose.current) return;
    restoreFocusOnClose.current = false;
    const target = returnFocusRef.current;
    (target?.isConnected ? target : newButtonRef.current)?.focus();
  }, [formState]);

  // Links from other pages open this one with a flag in the URL:
  //   /appointments?new=1         (dashboard "New appointment"): open the create form;
  //   /appointments?doctor=<id>   (a doctor's profile): show only that doctor's appointments.
  // Apply them once, then drop them from the URL so a reload doesn't reapply them.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const openNew = params.get("new") === "1";
    const doctorId = params.get("doctor");
    if (!openNew && doctorId === null) return;
    params.delete("new");
    params.delete("doctor");
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
    // Reading the URL is a one-time sync with the browser after the page loads,
    // which is what an effect is for; the server render can't know the URL here.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (openNew) setFormState({ mode: "create" });
    if (doctorId) setFilters({ ...NO_FILTERS, doctorId });
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Derived values: computed from state during render, never stored in state.
  const rows = useMemo(() => buildRows(appointments, patients, doctors), [appointments, patients, doctors]);
  const visibleRows = useMemo(() => filterRows(rows, filters, settings.timeZone), [rows, filters, settings.timeZone]);
  const filtersActive = hasActiveFilters(filters);
  const editing =
    formState?.mode === "edit"
      ? appointments.find((appointment) => appointment.id === formState.appointmentId)
      : undefined;
  const canceling = rows.find((row) => row.appointment.id === cancelingId) ?? null;
  const countOf = (status: AppointmentStatus) => appointments.filter((a) => a.status === status).length;

  function announce(message: string, tone: Notice["tone"] = "success") {
    setNotice((current) => ({ message, tone, key: (current?.key ?? 0) + 1 }));
  }

  /** "Maryan Abdi with Dr. Amina Yusuf on Nov 26, 2026 at 9:00 AM" */
  function describe(row: AppointmentRow): string {
    const { appointment, patient, doctor } = row;
    return (
      `${patient?.fullName ?? "Unknown patient"} with ${doctor?.fullName ?? "an unknown doctor"} ` +
      `on ${formatTimestamp(appointment.startsAt, settings)} at ${formatTime(appointment.startsAt, settings)}`
    );
  }

  function openForm(next: Exclude<FormState, null>) {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setFormState(next);
  }

  function closeForm() {
    restoreFocusOnClose.current = true;
    setFormState(null);
  }

  /** Returns an error if the data layer refused the booking, so the form can show it. */
  function handleSubmit(details: AppointmentDetails): AppointmentError | null {
    if (formState?.mode === "edit") {
      const result = updateAppointment(formState.appointmentId, details);
      if (!result.ok) return result.error;
      const row = buildRows([result.appointment], patients, doctors)[0];
      announce(`Appointment updated: ${describe(row)}.`);
    } else {
      const result = addAppointment(details);
      if (!result.ok) return result.error;
      setFilters(NO_FILTERS); // make sure the new appointment isn't hidden by an active filter
      const row = buildRows([result.appointment], patients, doctors)[0];
      announce(`Appointment booked: ${describe(row)}.`);
    }
    closeForm();
    return null;
  }

  function handleStatusChange(row: AppointmentRow, status: AppointmentStatus) {
    if (status === "cancelled") {
      setCancelingId(row.appointment.id); // cancelling always asks first
      return;
    }
    const result = changeStatus(row.appointment.id, status);
    if (!result.ok) {
      announce(getAppointmentErrorMessage(result.error, settings), "error");
      return;
    }
    announce(`${row.patient?.fullName ?? "The"} appointment is now ${APPOINTMENT_STATUS_LABELS[status].toLowerCase()}.`);
  }

  function confirmCancel() {
    if (!canceling) return;
    const result = changeStatus(canceling.appointment.id, "cancelled");
    if (result.ok) announce(`Appointment cancelled: ${describe(canceling)}.`);
    else announce(getAppointmentErrorMessage(result.error, settings), "error");
    setCancelingId(null);
  }

  const setFilter = <K extends keyof AppointmentFilters>(key: K, value: AppointmentFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  return (
    <>
      <section className="welcome-section">
        <div>
          <p className="eyebrow">APPOINTMENT MANAGEMENT</p>
          <h2>Appointments</h2>
          <p className="welcome-subtitle">
            Book patients with doctors, track each visit&rsquo;s status, and avoid double-booking.
            Times are shown in the clinic&rsquo;s time zone ({settings.timeZone}). Sample data only:
            changes are temporary and reset when you reload the page.
          </p>
        </div>
        <button
          ref={newButtonRef}
          type="button"
          className="primary-button"
          aria-expanded={formState !== null}
          onClick={() => openForm({ mode: "create" })}
        >
          ＋ New Appointment
        </button>
      </section>

      <NoticeBanner message={notice?.message ?? null} tone={notice?.tone} onDismiss={() => setNotice(null)} />

      {formState && (
        <AppointmentForm
          // A new key resets the form's internal state when switching between create / edit targets.
          key={editing ? editing.id : "create"}
          mode={formState.mode}
          initialValues={editing ? appointmentToFormValues(editing, settings.timeZone) : EMPTY_APPOINTMENT_FORM}
          patients={patients}
          doctors={doctors}
          appointments={appointments}
          settings={settings}
          status={editing?.status ?? "scheduled"}
          editing={editing}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      <section className="stats-grid appointments-stats" aria-label="Appointment statistics">
        <article className="stat-card tone-purple">
          <div className="stat-top"><span>Total appointments</span><div className="stat-icon" aria-hidden="true">▦</div></div>
          <div className="stat-value">{appointments.length}</div>
          <div className="stat-bottom"><span className="appointments-stat-note">All statuses</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-blue">
          <div className="stat-top"><span>Scheduled</span><div className="stat-icon" aria-hidden="true">◷</div></div>
          <div className="stat-value">{countOf("scheduled")}</div>
          <div className="stat-bottom"><span className="appointments-stat-note">Awaiting confirmation</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-mint">
          <div className="stat-top"><span>Confirmed</span><div className="stat-icon" aria-hidden="true">✓</div></div>
          <div className="stat-value">{countOf("confirmed")}</div>
          <div className="stat-bottom"><span className="appointments-stat-note">Ready to go</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-coral">
          <div className="stat-top"><span>Cancelled</span><div className="stat-icon" aria-hidden="true">✕</div></div>
          <div className="stat-value">{countOf("cancelled")}</div>
          <div className="stat-bottom"><span className="appointments-stat-note">Slots freed</span></div>
          <div className="card-decoration" />
        </article>
      </section>

      <section className="panel">
        <div className="list-toolbar">
          <div className="search-field">
            <label htmlFor="appointment-search" className="visually-hidden">
              Search appointments by patient, doctor or reason
            </label>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              id="appointment-search"
              type="search"
              className="search-input"
              placeholder="Search patient, doctor or reason…"
              value={filters.query}
              onChange={(event) => setFilter("query", event.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="filter-status" className="visually-hidden">Filter by status</label>
            <select
              id="filter-status" className="field-control filter-control" value={filters.status}
              onChange={(event) => setFilter("status", event.target.value as AppointmentFilters["status"])}
            >
              <option value="all">All statuses</option>
              {APPOINTMENT_STATUSES.map((status) => (
                <option key={status} value={status}>{APPOINTMENT_STATUS_LABELS[status]}</option>
              ))}
            </select>

            <label htmlFor="filter-doctor" className="visually-hidden">Filter by doctor</label>
            <select
              id="filter-doctor" className="field-control filter-control" value={filters.doctorId}
              onChange={(event) => setFilter("doctorId", event.target.value)}
            >
              <option value="all">All doctors</option>
              {doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.fullName}{doctor.status === "inactive" ? " (inactive)" : ""}
                </option>
              ))}
            </select>

            <label htmlFor="filter-date" className="visually-hidden">Filter by date</label>
            <input
              id="filter-date" type="date" className="field-control filter-control" value={filters.date}
              onChange={(event) => setFilter("date", event.target.value)}
            />
            <button
              type="button" className="btn-secondary"
              onClick={() => setFilter("date", todayInTimeZone(settings.timeZone))}
            >
              Today
            </button>
            {filtersActive && (
              <button type="button" className="btn-secondary" onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </button>
            )}
          </div>

          <p className="result-count" aria-live="polite">
            {filtersActive
              ? `${visibleRows.length} of ${appointments.length} appointments`
              : `${appointments.length} ${appointments.length === 1 ? "appointment" : "appointments"}`}
          </p>
        </div>

        {visibleRows.length > 0 ? (
          <AppointmentTable
            rows={visibleRows}
            settings={settings}
            onEdit={(row) => openForm({ mode: "edit", appointmentId: row.appointment.id })}
            onCancel={(row) => setCancelingId(row.appointment.id)}
            onStatusChange={handleStatusChange}
          />
        ) : filtersActive ? (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">⌕</div>
            <h3>No matching appointments</h3>
            <p>Nothing matches the current search and filters. Try removing one.</p>
            <button type="button" className="btn-secondary" onClick={() => setFilters(NO_FILTERS)}>Show all appointments</button>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">▦</div>
            <h3>No appointments yet</h3>
            <p>Book the first appointment to start filling the schedule.</p>
            <button type="button" className="primary-button" onClick={() => openForm({ mode: "create" })}>
              ＋ New Appointment
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={canceling !== null}
        title="Cancel this appointment?"
        confirmLabel="Cancel appointment"
        cancelLabel="Keep appointment"
        onConfirm={confirmCancel}
        onCancel={() => setCancelingId(null)}
      >
        <p>{canceling ? describe(canceling) : ""}</p>
        <p className="dialog-note">
          The time slot becomes available again. The appointment stays in the list as Cancelled.
        </p>
      </ConfirmDialog>
    </>
  );
}
