"use client";

import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { SelectField, TextField } from "@/components/ui/form-fields";
import {
  DEPARTMENTS,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_STATUS_LABELS,
  EMPLOYMENT_TYPES,
  EMPLOYMENT_TYPE_LABELS,
  MAX_JOB_TITLE_LENGTH,
  type StaffError,
  type StaffFormErrors,
  type StaffFormValues,
  type StaffInput,
  type StaffMember,
} from "../types";
import { parseStaffForm } from "../validation";
import { getStaffErrorMessage } from "../validation-messages";

interface StaffFormProps {
  mode: "create" | "edit";
  initialValues: StaffFormValues;
  /** This clinic's staff, for the duplicate email check. */
  staff: readonly StaffMember[];
  editingId?: string;
  /** Returns an error when the data layer refused the data, or null on success. */
  onSubmit: (data: StaffInput) => StaffError | null;
  onClose: () => void;
}

type ChangeTarget = HTMLInputElement | HTMLSelectElement;

const TYPE_OPTIONS = EMPLOYMENT_TYPES.map((value) => ({ value, label: EMPLOYMENT_TYPE_LABELS[value] }));
const STATUS_OPTIONS = EMPLOYMENT_STATUSES.map((value) => ({ value, label: EMPLOYMENT_STATUS_LABELS[value] }));

/** One form for adding and editing a staff profile. Same validation timing as the patient form. */
export function StaffForm({ mode, initialValues, staff, editingId, onSubmit, onClose }: StaffFormProps) {
  const [values, setValues] = useState<StaffFormValues>(initialValues);
  const [errors, setErrors] = useState<StaffFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Keep a department that isn't in the list (typed in an older record).
  const knownDepartment = (DEPARTMENTS as readonly string[]).includes(initialValues.department);
  const departmentOptions = [
    ...DEPARTMENTS,
    ...(initialValues.department && !knownDepartment ? [initialValues.department] : []),
  ].map((value) => ({ value, label: value }));

  const validate = (next: StaffFormValues) => parseStaffForm(next, { staff, editingId });

  function handleChange(field: keyof StaffFormValues, event: ChangeEvent<ChangeTarget>) {
    const next = { ...values, [field]: event.target.value } as StaffFormValues;
    setValues(next);
    if (submitAttempted || errors[field]) {
      const result = validate(next);
      setErrors((current) => ({ ...current, [field]: result.success ? undefined : result.errors[field] }));
    }
  }

  function handleBlur(field: keyof StaffFormValues) {
    const result = validate(values);
    setErrors((current) => ({ ...current, [field]: result.success ? undefined : result.errors[field] }));
  }

  function focusFirstProblem() {
    requestAnimationFrame(() => {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);
    const result = validate(values);
    if (!result.success) {
      setErrors(result.errors);
      focusFirstProblem();
      return;
    }
    const refused = onSubmit(result.data);
    if (refused) {
      setErrors(refused.code.startsWith("email") ? { email: refused } : {});
      focusFirstProblem();
      return;
    }
    setErrors({});
  }

  function handleReset() {
    setValues(initialValues);
    setErrors({});
    setSubmitAttempted(false);
    formRef.current?.querySelector<HTMLElement>("input")?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  const bind = (field: keyof StaffFormValues) => ({
    name: field,
    value: values[field],
    error: errors[field] ? getStaffErrorMessage(errors[field]) : undefined,
    onChange: (event: ChangeEvent<ChangeTarget>) => handleChange(field, event),
    onBlur: () => handleBlur(field),
  });

  const errorCount = Object.values(errors).filter(Boolean).length;
  const title = mode === "create" ? "Add staff member" : "Edit staff member";

  return (
    <section className="panel form-panel" aria-labelledby="staff-form-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{mode === "create" ? "NEW STAFF PROFILE" : "EDIT STAFF PROFILE"}</p>
          <h3 id="staff-form-title">{title}</h3>
          <p className="panel-subtitle">Fields marked * are required. Use fictional details only while testing.</p>
        </div>
      </div>

      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate>
        {submitAttempted && errorCount > 0 && (
          <div className="form-alert" role="alert">
            Please correct the {errorCount} highlighted {errorCount === 1 ? "field" : "fields"} below.
          </div>
        )}

        <div className="form-grid">
          <div className="form-span-2">
            <TextField label="Full name" required autoFocus autoComplete="off" maxLength={100} {...bind("fullName")} />
          </div>
          <TextField label="Job title" required autoComplete="off" maxLength={MAX_JOB_TITLE_LENGTH} hint="e.g. Receptionist, Senior Nurse." {...bind("jobTitle")} />
          <SelectField label="Department" required placeholder="Select…" options={departmentOptions} {...bind("department")} />
          <TextField label="Email" required type="email" inputMode="email" autoComplete="off" maxLength={254} {...bind("email")} />
          <TextField label="Phone number" required type="tel" inputMode="tel" autoComplete="off" hint="Include the country code." {...bind("phone")} />
          <SelectField label="Employment type" options={TYPE_OPTIONS} {...bind("employmentType")} />
          <TextField label="Start date" type="date" hint="Optional." {...bind("startDate")} />
          <SelectField
            label="Employment status" options={STATUS_OPTIONS}
            hint="Inactive keeps the record for people who have left." {...bind("employmentStatus")}
          />
        </div>

        <div className="form-actions">
          <p className="form-legend"><span aria-hidden="true">*</span> Required</p>
          <button type="button" className="btn-secondary" onClick={handleReset}>Reset</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
          <button type="submit" className="primary-button">
            {mode === "create" ? "Add staff member" : "Save changes"}
          </button>
        </div>
      </form>
    </section>
  );
}
