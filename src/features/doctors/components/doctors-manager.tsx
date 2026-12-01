"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NoticeBanner } from "@/components/ui/notice-banner";
import type { Clinic } from "@/lib/tenant/current-clinic";
import { useManageDoctors } from "../use-doctors";
import {
  AVAILABILITY_LABELS,
  DOCTOR_AVAILABILITIES,
  DOCTOR_STATUSES,
  DOCTOR_STATUS_LABELS,
  EMPTY_DOCTOR_FORM,
  WEEKDAYS,
  WEEKDAY_LABELS,
  type Doctor,
  type DoctorError,
  type DoctorInput,
} from "../types";
import {
  NO_DOCTOR_FILTERS,
  doctorToFormValues,
  filterDoctors,
  hasActiveDoctorFilters,
  type DoctorFilters,
} from "../utils";
import { getDoctorErrorMessage } from "../validation-messages";
import { DoctorDetailsDialog } from "./doctor-details-dialog";
import { DoctorForm } from "./doctor-form";
import { DoctorTable } from "./doctor-table";

/** Which form (if any) is open. `null` means the form is closed. */
type FormState = { mode: "create" } | { mode: "edit"; doctorId: string } | null;

interface Notice {
  message: string;
  tone: "success" | "error";
  key: number;
}

const NOTICE_DURATION_MS = 6000;

/**
 * The Doctors page: header, statistics, search and filters, table, form and
 * dialogs. Same structure as PatientsManager: this is the only component that
 * owns UI state; children are presentational. Data comes from useManageDoctors.
 */
export function DoctorsManager({ clinic }: { clinic: Clinic }) {
  const { settings } = clinic;
  const { doctors, addDoctor, updateDoctor, setDoctorStatus, deleteDoctor, appointmentSummaryFor } =
    useManageDoctors(clinic.id);

  const [filters, setFilters] = useState<DoctorFilters>(NO_DOCTOR_FILTERS);
  const [formState, setFormState] = useState<FormState>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const returnFocusRef = useRef<HTMLElement | null>(null);
  const restoreFocusOnClose = useRef(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (formState !== null || !restoreFocusOnClose.current) return;
    restoreFocusOnClose.current = false;
    const target = returnFocusRef.current;
    (target?.isConnected ? target : addButtonRef.current)?.focus();
  }, [formState]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Derived values: computed from state during render, never stored in state.
  const results = useMemo(() => filterDoctors(doctors, filters), [doctors, filters]);
  const filtersActive = hasActiveDoctorFilters(filters);
  const specialtiesInUse = useMemo(
    () => [...new Set(doctors.map((doctor) => doctor.specialty))].sort((a, b) => a.localeCompare(b)),
    [doctors],
  );
  const activeCount = doctors.filter((d) => d.status === "active").length;
  const availableCount = doctors.filter((d) => d.status === "active" && d.availability === "available").length;
  const onLeaveCount = doctors.filter((d) => d.status === "active" && d.availability === "on_leave").length;

  const find = (id: string | null) => doctors.find((doctor) => doctor.id === id) ?? null;
  const viewing = find(viewingId);
  const toggling = find(togglingId);
  const deleting = find(deletingId);
  const editing = formState?.mode === "edit" ? find(formState.doctorId) : null;
  const togglingUpcoming = toggling ? appointmentSummaryFor(toggling.id).upcoming : 0;

  function announce(message: string, tone: Notice["tone"] = "success") {
    setNotice((current) => ({ message, tone, key: (current?.key ?? 0) + 1 }));
  }

  function openForm(next: Exclude<FormState, null>) {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setViewingId(null);
    setFormState(next);
  }

  function closeForm() {
    restoreFocusOnClose.current = true;
    setFormState(null);
  }

  function handleSubmit(data: DoctorInput): DoctorError | null {
    if (formState?.mode === "edit") {
      const result = updateDoctor(formState.doctorId, data);
      if (!result.ok) return result.error;
      announce(`${result.doctor.fullName}'s profile was updated.`);
    } else {
      const result = addDoctor(data);
      if (!result.ok) return result.error;
      setFilters(NO_DOCTOR_FILTERS); // make sure the new doctor isn't hidden by a filter
      announce(`${result.doctor.fullName} was added and can now be booked.`);
    }
    closeForm();
    return null;
  }

  function confirmToggle() {
    if (!toggling) return;
    const next = toggling.status === "active" ? "inactive" : "active";
    const result = setDoctorStatus(toggling.id, next);
    if (!result.ok) announce(getDoctorErrorMessage(result.error), "error");
    else if (next === "inactive") announce(`${toggling.fullName} was deactivated. Past appointments are kept.`);
    else announce(`${toggling.fullName} was reactivated and can be booked again.`);
    setTogglingId(null);
  }

  function confirmDelete() {
    if (!deleting) return;
    const result = deleteDoctor(deleting.id);
    if (!result.ok) announce(getDoctorErrorMessage(result.error), "error");
    else {
      if (formState?.mode === "edit" && formState.doctorId === deleting.id) closeForm();
      announce(`${deleting.fullName} was deleted.`);
    }
    setDeletingId(null);
  }

  const setFilter = <K extends keyof DoctorFilters>(key: K, value: DoctorFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  return (
    <>
      <section className="welcome-section">
        <div>
          <p className="eyebrow">DOCTOR MANAGEMENT</p>
          <h2>Doctors</h2>
          <p className="welcome-subtitle">
            Keep doctor profiles, working days and hours up to date. Only active, available doctors can be booked,
            and only during their working hours. Sample data only: changes are temporary and reset when you reload the page.
          </p>
        </div>
        <button
          ref={addButtonRef}
          type="button"
          className="primary-button"
          aria-expanded={formState !== null}
          onClick={() => openForm({ mode: "create" })}
        >
          ＋ Add Doctor
        </button>
      </section>

      <NoticeBanner message={notice?.message ?? null} tone={notice?.tone} onDismiss={() => setNotice(null)} />

      {formState && (
        <DoctorForm
          key={editing ? editing.id : "create"}
          mode={formState.mode}
          initialValues={editing ? doctorToFormValues(editing) : EMPTY_DOCTOR_FORM}
          doctors={doctors}
          editingId={editing?.id}
          upcomingCount={editing ? appointmentSummaryFor(editing.id).upcoming : 0}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      <section className="stats-grid team-stats" aria-label="Doctor statistics">
        <article className="stat-card tone-coral">
          <div className="stat-top"><span>Total doctors</span><div className="stat-icon" aria-hidden="true">✚</div></div>
          <div className="stat-value">{doctors.length}</div>
          <div className="stat-bottom"><span className="team-stat-note">Including inactive</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-mint">
          <div className="stat-top"><span>Available</span><div className="stat-icon" aria-hidden="true">✓</div></div>
          <div className="stat-value">{availableCount}</div>
          <div className="stat-bottom"><span className="team-stat-note">Can take new bookings</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-blue">
          <div className="stat-top"><span>On leave</span><div className="stat-icon" aria-hidden="true">◷</div></div>
          <div className="stat-value">{onLeaveCount}</div>
          <div className="stat-bottom"><span className="team-stat-note">Bookings paused</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-purple">
          <div className="stat-top"><span>Inactive</span><div className="stat-icon" aria-hidden="true">✕</div></div>
          <div className="stat-value">{doctors.length - activeCount}</div>
          <div className="stat-bottom"><span className="team-stat-note">History kept</span></div>
          <div className="card-decoration" />
        </article>
      </section>

      <section className="panel">
        <div className="list-toolbar">
          <div className="search-field">
            <label htmlFor="doctor-search" className="visually-hidden">
              Search doctors by name, specialisation, email, phone or licence number
            </label>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              id="doctor-search"
              type="search"
              className="search-input"
              placeholder="Search name, specialisation, email or phone…"
              value={filters.query}
              onChange={(event) => setFilter("query", event.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="filter-specialty" className="visually-hidden">Filter by specialisation</label>
            <select
              id="filter-specialty" className="field-control filter-control" value={filters.specialty}
              onChange={(event) => setFilter("specialty", event.target.value)}
            >
              <option value="all">All specialisations</option>
              {specialtiesInUse.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
            </select>

            <label htmlFor="filter-doctor-status" className="visually-hidden">Filter by record status</label>
            <select
              id="filter-doctor-status" className="field-control filter-control" value={filters.status}
              onChange={(event) => setFilter("status", event.target.value as DoctorFilters["status"])}
            >
              <option value="all">Active and inactive</option>
              {DOCTOR_STATUSES.map((status) => <option key={status} value={status}>{DOCTOR_STATUS_LABELS[status]} only</option>)}
            </select>

            <label htmlFor="filter-availability" className="visually-hidden">Filter by availability</label>
            <select
              id="filter-availability" className="field-control filter-control" value={filters.availability}
              onChange={(event) => setFilter("availability", event.target.value as DoctorFilters["availability"])}
            >
              <option value="all">Any availability</option>
              {DOCTOR_AVAILABILITIES.map((value) => <option key={value} value={value}>{AVAILABILITY_LABELS[value]}</option>)}
            </select>

            <label htmlFor="filter-working-day" className="visually-hidden">Filter by working day</label>
            <select
              id="filter-working-day" className="field-control filter-control" value={filters.workingDay}
              onChange={(event) => setFilter("workingDay", event.target.value as DoctorFilters["workingDay"])}
            >
              <option value="all">Any working day</option>
              {WEEKDAYS.map((day) => <option key={day} value={day}>Works {WEEKDAY_LABELS[day]}</option>)}
            </select>

            {filtersActive && (
              <button type="button" className="btn-secondary" onClick={() => setFilters(NO_DOCTOR_FILTERS)}>
                Clear filters
              </button>
            )}
          </div>

          <p className="result-count" aria-live="polite">
            {filtersActive
              ? `${results.length} of ${doctors.length} doctors`
              : `${doctors.length} ${doctors.length === 1 ? "doctor" : "doctors"}`}
          </p>
        </div>

        {results.length > 0 ? (
          <DoctorTable
            doctors={results}
            settings={settings}
            summaryFor={appointmentSummaryFor}
            onView={(doctor: Doctor) => setViewingId(doctor.id)}
            onEdit={(doctor: Doctor) => openForm({ mode: "edit", doctorId: doctor.id })}
            onToggleActive={(doctor: Doctor) => setTogglingId(doctor.id)}
            onDelete={(doctor: Doctor) => setDeletingId(doctor.id)}
          />
        ) : filtersActive ? (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">⌕</div>
            <h3>No matching doctors</h3>
            <p>Nothing matches the current search and filters. Try removing one.</p>
            <button type="button" className="btn-secondary" onClick={() => setFilters(NO_DOCTOR_FILTERS)}>Show all doctors</button>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">✚</div>
            <h3>No doctors yet</h3>
            <p>Add a doctor with their working days and hours, then start booking appointments.</p>
            <button type="button" className="primary-button" onClick={() => openForm({ mode: "create" })}>
              ＋ Add Doctor
            </button>
          </div>
        )}
      </section>

      <DoctorDetailsDialog
        doctor={viewing}
        summary={viewing ? appointmentSummaryFor(viewing.id) : null}
        settings={settings}
        onEdit={(doctor) => openForm({ mode: "edit", doctorId: doctor.id })}
        onClose={() => setViewingId(null)}
      />

      <ConfirmDialog
        open={toggling !== null}
        title={toggling?.status === "active" ? "Deactivate this doctor?" : "Reactivate this doctor?"}
        confirmLabel={toggling?.status === "active" ? "Deactivate doctor" : "Reactivate doctor"}
        onConfirm={confirmToggle}
        onCancel={() => setTogglingId(null)}
      >
        {toggling?.status === "active" ? (
          <>
            <p>
              <strong>{toggling.fullName}</strong> will no longer be offered for new appointments. Their profile and
              every past appointment are kept.
            </p>
            {togglingUpcoming > 0 && (
              <p className="dialog-warning">
                {togglingUpcoming} upcoming {togglingUpcoming === 1 ? "appointment stays" : "appointments stay"} booked
                with this doctor. Reschedule them with another doctor or cancel them on the{" "}
                <Link href={`/appointments?doctor=${encodeURIComponent(toggling.id)}`}>Appointments page</Link>.
              </p>
            )}
          </>
        ) : (
          <p>
            <strong>{toggling?.fullName}</strong> will be bookable again during their working hours.
          </p>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this doctor?"
        confirmLabel="Delete doctor"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingId(null)}
      >
        <p>
          <strong>{deleting?.fullName}</strong> has no appointments, so the profile can be removed completely. This
          cannot be undone.
        </p>
        <p className="dialog-note">
          Doctors with appointment history can&rsquo;t be deleted, only deactivated. Demo data: reloading the page restores the sample doctors.
        </p>
      </ConfirmDialog>
    </>
  );
}
