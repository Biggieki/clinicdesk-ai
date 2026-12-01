"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { NoticeBanner } from "@/components/ui/notice-banner";
import type { Clinic } from "@/lib/tenant/current-clinic";
import { useStaff } from "../use-staff";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_STATUS_LABELS,
  EMPTY_STAFF_FORM,
  type StaffError,
  type StaffInput,
  type StaffMember,
} from "../types";
import {
  NO_STAFF_FILTERS,
  filterStaff,
  hasActiveStaffFilters,
  staffToFormValues,
  type StaffFilters,
} from "../utils";
import { getStaffErrorMessage } from "../validation-messages";
import { StaffDetailsDialog } from "./staff-details-dialog";
import { StaffForm } from "./staff-form";
import { StaffTable } from "./staff-table";

type FormState = { mode: "create" } | { mode: "edit"; staffId: string } | null;

interface Notice {
  message: string;
  tone: "success" | "error";
  key: number;
}

const NOTICE_DURATION_MS = 6000;

/**
 * The Staff page: header, statistics, search and filters, table, form and
 * dialogs. Same structure as PatientsManager and DoctorsManager.
 */
export function StaffManager({ clinic }: { clinic: Clinic }) {
  const { staff, addStaff, updateStaff, setEmploymentStatus, deleteStaff } = useStaff(clinic.id);

  const [filters, setFilters] = useState<StaffFilters>(NO_STAFF_FILTERS);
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

  const results = useMemo(() => filterStaff(staff, filters), [staff, filters]);
  const filtersActive = hasActiveStaffFilters(filters);
  const departmentsInUse = useMemo(
    () => [...new Set(staff.map((member) => member.department))].sort((a, b) => a.localeCompare(b)),
    [staff],
  );
  const countOf = (status: StaffMember["employmentStatus"]) => staff.filter((m) => m.employmentStatus === status).length;

  const find = (id: string | null) => staff.find((member) => member.id === id) ?? null;
  const viewing = find(viewingId);
  const toggling = find(togglingId);
  const deleting = find(deletingId);
  const editing = formState?.mode === "edit" ? find(formState.staffId) : null;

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

  function handleSubmit(data: StaffInput): StaffError | null {
    if (formState?.mode === "edit") {
      const result = updateStaff(formState.staffId, data);
      if (!result.ok) return result.error;
      announce(`${result.member.fullName}'s profile was updated.`);
    } else {
      const result = addStaff(data);
      if (!result.ok) return result.error;
      setFilters(NO_STAFF_FILTERS);
      announce(`${result.member.fullName} was added to the staff list.`);
    }
    closeForm();
    return null;
  }

  function confirmToggle() {
    if (!toggling) return;
    const next = toggling.employmentStatus === "inactive" ? "active" : "inactive";
    const result = setEmploymentStatus(toggling.id, next);
    if (!result.ok) announce(getStaffErrorMessage(result.error), "error");
    else announce(`${toggling.fullName} is now ${EMPLOYMENT_STATUS_LABELS[next].toLowerCase()}.`);
    setTogglingId(null);
  }

  function confirmDelete() {
    if (!deleting) return;
    const result = deleteStaff(deleting.id);
    if (!result.ok) announce(getStaffErrorMessage(result.error), "error");
    else {
      if (formState?.mode === "edit" && formState.staffId === deleting.id) closeForm();
      announce(`${deleting.fullName} was deleted.`);
    }
    setDeletingId(null);
  }

  const setFilter = <K extends keyof StaffFilters>(key: K, value: StaffFilters[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));

  return (
    <>
      <section className="welcome-section">
        <div>
          <p className="eyebrow">STAFF MANAGEMENT</p>
          <h2>Staff</h2>
          <p className="welcome-subtitle">
            Keep track of nurses, reception, lab, pharmacy and admin colleagues. Mark people who have left as
            Inactive to keep their record. Sample data only: changes are temporary and reset when you reload the page.
          </p>
        </div>
        <button
          ref={addButtonRef}
          type="button"
          className="primary-button"
          aria-expanded={formState !== null}
          onClick={() => openForm({ mode: "create" })}
        >
          ＋ Add Staff
        </button>
      </section>

      <NoticeBanner message={notice?.message ?? null} tone={notice?.tone} onDismiss={() => setNotice(null)} />

      {formState && (
        <StaffForm
          key={editing ? editing.id : "create"}
          mode={formState.mode}
          initialValues={editing ? staffToFormValues(editing) : EMPTY_STAFF_FORM}
          staff={staff}
          editingId={editing?.id}
          onSubmit={handleSubmit}
          onClose={closeForm}
        />
      )}

      <section className="stats-grid team-stats" aria-label="Staff statistics">
        <article className="stat-card tone-blue">
          <div className="stat-top"><span>Total staff</span><div className="stat-icon" aria-hidden="true">♙</div></div>
          <div className="stat-value">{staff.length}</div>
          <div className="stat-bottom"><span className="team-stat-note">Including inactive</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-mint">
          <div className="stat-top"><span>Active</span><div className="stat-icon" aria-hidden="true">✓</div></div>
          <div className="stat-value">{countOf("active")}</div>
          <div className="stat-bottom"><span className="team-stat-note">Working now</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-coral">
          <div className="stat-top"><span>On leave</span><div className="stat-icon" aria-hidden="true">◷</div></div>
          <div className="stat-value">{countOf("on_leave")}</div>
          <div className="stat-bottom"><span className="team-stat-note">Temporarily away</span></div>
          <div className="card-decoration" />
        </article>
        <article className="stat-card tone-purple">
          <div className="stat-top"><span>Departments</span><div className="stat-icon" aria-hidden="true">▤</div></div>
          <div className="stat-value">{departmentsInUse.length}</div>
          <div className="stat-bottom"><span className="team-stat-note">With at least one person</span></div>
          <div className="card-decoration" />
        </article>
      </section>

      <section className="panel">
        <div className="list-toolbar">
          <div className="search-field">
            <label htmlFor="staff-search" className="visually-hidden">
              Search staff by name, job title, department, email or phone
            </label>
            <span className="search-icon" aria-hidden="true">⌕</span>
            <input
              id="staff-search"
              type="search"
              className="search-input"
              placeholder="Search name, job title, email or phone…"
              value={filters.query}
              onChange={(event) => setFilter("query", event.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="filter-group">
            <label htmlFor="filter-department" className="visually-hidden">Filter by department</label>
            <select
              id="filter-department" className="field-control filter-control" value={filters.department}
              onChange={(event) => setFilter("department", event.target.value)}
            >
              <option value="all">All departments</option>
              {departmentsInUse.map((department) => <option key={department} value={department}>{department}</option>)}
            </select>

            <label htmlFor="filter-employment-status" className="visually-hidden">Filter by employment status</label>
            <select
              id="filter-employment-status" className="field-control filter-control" value={filters.employmentStatus}
              onChange={(event) => setFilter("employmentStatus", event.target.value as StaffFilters["employmentStatus"])}
            >
              <option value="all">Any status</option>
              {EMPLOYMENT_STATUSES.map((status) => <option key={status} value={status}>{EMPLOYMENT_STATUS_LABELS[status]}</option>)}
            </select>

            {filtersActive && (
              <button type="button" className="btn-secondary" onClick={() => setFilters(NO_STAFF_FILTERS)}>
                Clear filters
              </button>
            )}
          </div>

          <p className="result-count" aria-live="polite">
            {filtersActive
              ? `${results.length} of ${staff.length} staff members`
              : `${staff.length} ${staff.length === 1 ? "staff member" : "staff members"}`}
          </p>
        </div>

        {results.length > 0 ? (
          <StaffTable
            staff={results}
            onView={(member) => setViewingId(member.id)}
            onEdit={(member) => openForm({ mode: "edit", staffId: member.id })}
            onToggleActive={(member) => setTogglingId(member.id)}
            onDelete={(member) => setDeletingId(member.id)}
          />
        ) : filtersActive ? (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">⌕</div>
            <h3>No matching staff</h3>
            <p>Nothing matches the current search and filters. Try removing one.</p>
            <button type="button" className="btn-secondary" onClick={() => setFilters(NO_STAFF_FILTERS)}>Show all staff</button>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon" aria-hidden="true">♙</div>
            <h3>No staff yet</h3>
            <p>Add the people who run the clinic: reception, nursing, lab, pharmacy and admin.</p>
            <button type="button" className="primary-button" onClick={() => openForm({ mode: "create" })}>
              ＋ Add Staff
            </button>
          </div>
        )}
      </section>

      <StaffDetailsDialog
        member={viewing}
        settings={clinic.settings}
        onEdit={(member) => openForm({ mode: "edit", staffId: member.id })}
        onClose={() => setViewingId(null)}
      />

      <ConfirmDialog
        open={toggling !== null}
        title={toggling?.employmentStatus === "inactive" ? "Reactivate this staff member?" : "Deactivate this staff member?"}
        confirmLabel={toggling?.employmentStatus === "inactive" ? "Reactivate" : "Deactivate"}
        onConfirm={confirmToggle}
        onCancel={() => setTogglingId(null)}
      >
        <p>
          {toggling?.employmentStatus === "inactive"
            ? <><strong>{toggling.fullName}</strong> will be marked Active again.</>
            : <><strong>{toggling?.fullName}</strong> will be marked Inactive. The profile is kept so you have a record of who worked here.</>}
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this staff member?"
        confirmLabel="Delete staff member"
        onConfirm={confirmDelete}
        onCancel={() => setDeletingId(null)}
      >
        <p>
          <strong>{deleting?.fullName}</strong>&rsquo;s profile will be removed completely. This cannot be undone.
        </p>
        <p className="dialog-note">
          If they have left the clinic, consider Deactivate instead to keep the record. Demo data: reloading the page restores the sample staff.
        </p>
      </ConfirmDialog>
    </>
  );
}
