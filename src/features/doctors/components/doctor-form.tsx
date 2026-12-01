"use client";

import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { CheckboxGroupField, SelectField, TextField } from "@/components/ui/form-fields";
import {
  AVAILABILITY_LABELS,
  DOCTOR_AVAILABILITIES,
  DOCTOR_STATUSES,
  DOCTOR_STATUS_LABELS,
  MAX_QUALIFICATIONS_LENGTH,
  SPECIALTIES,
  WEEKDAYS,
  WEEKDAY_SHORT_LABELS,
  type Doctor,
  type DoctorError,
  type DoctorFormErrors,
  type DoctorFormValues,
  type DoctorInput,
  type Weekday,
} from "../types";
import { parseDoctorForm } from "../validation";
import { getDoctorErrorMessage } from "../validation-messages";

interface DoctorFormProps {
  mode: "create" | "edit";
  /** Starting values. "Reset" returns the form to exactly these. */
  initialValues: DoctorFormValues;
  /** This clinic's doctors, for the duplicate email / licence checks. */
  doctors: readonly Doctor[];
  /** Editing only: the doctor being edited. */
  editingId?: string;
  /** Upcoming appointments of the doctor being edited, for the "inactive" warning. */
  upcomingCount?: number;
  /** Returns an error when the data layer refused the data, or null on success. */
  onSubmit: (data: DoctorInput) => DoctorError | null;
  onClose: () => void;
}

type TextFieldName = Exclude<keyof DoctorFormValues, "workingDays">;
type ChangeTarget = HTMLInputElement | HTMLSelectElement;

const WEEKDAY_OPTIONS = WEEKDAYS.map((day) => ({ value: day, label: WEEKDAY_SHORT_LABELS[day] }));
const AVAILABILITY_OPTIONS = DOCTOR_AVAILABILITIES.map((value) => ({ value, label: AVAILABILITY_LABELS[value] }));
const STATUS_OPTIONS = DOCTOR_STATUSES.map((value) => ({ value, label: DOCTOR_STATUS_LABELS[value] }));

/** Which field a data-layer error belongs to. */
function fieldForError(error: DoctorError): keyof DoctorFormValues | null {
  if (error.code.startsWith("email")) return "email";
  if (error.code.startsWith("licenseNumber")) return "licenseNumber";
  return null;
}

/**
 * One form for adding and editing a doctor. Same behaviour as the patient
 * form: checked on blur, live once an error is showing, in full on submit,
 * with focus moved to the first problem.
 */
export function DoctorForm({
  mode, initialValues, doctors, editingId, upcomingCount = 0, onSubmit, onClose,
}: DoctorFormProps) {
  const [values, setValues] = useState<DoctorFormValues>(initialValues);
  const [errors, setErrors] = useState<DoctorFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Keep a specialisation that isn't in the suggested list (typed in an older record).
  const knownSpecialty = (SPECIALTIES as readonly string[]).includes(initialValues.specialty);
  const specialtyOptions = [
    ...SPECIALTIES,
    ...(initialValues.specialty && !knownSpecialty ? [initialValues.specialty] : []),
  ].map((value) => ({ value, label: value }));

  const validate = (next: DoctorFormValues) => parseDoctorForm(next, { doctors, editingId });

  function update(field: keyof DoctorFormValues, next: DoctorFormValues) {
    setValues(next);
    setRefusal(null);
    if (submitAttempted || errors[field]) {
      const result = validate(next);
      const fresh: DoctorFormErrors = result.success ? {} : result.errors;
      // The end time's "must be later" error depends on the start time, so refresh both.
      const linked = field === "workStart" || field === "workEnd" ? { workEnd: fresh.workEnd } : {};
      setErrors((current) => ({ ...current, [field]: fresh[field], ...linked }));
    }
  }

  function handleBlur(field: keyof DoctorFormValues) {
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
      const field = fieldForError(refused);
      if (field) {
        setErrors({ [field]: refused });
        focusFirstProblem();
      } else {
        setRefusal(getDoctorErrorMessage(refused));
      }
      return;
    }
    setErrors({});
  }

  function handleReset() {
    setValues(initialValues);
    setErrors({});
    setRefusal(null);
    setSubmitAttempted(false);
    formRef.current?.querySelector<HTMLElement>("input")?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  /** Props every text/select field needs, so each field below stays one line. */
  const bind = (field: TextFieldName) => ({
    name: field,
    value: values[field],
    error: errors[field] ? getDoctorErrorMessage(errors[field]) : undefined,
    onChange: (event: ChangeEvent<ChangeTarget>) => update(field, { ...values, [field]: event.target.value } as DoctorFormValues),
    onBlur: () => handleBlur(field),
  });

  const errorCount = Object.values(errors).filter(Boolean).length;
  const showsInactiveWarning = mode === "edit" && values.status === "inactive" && initialValues.status === "active" && upcomingCount > 0;
  const title = mode === "create" ? "Add doctor" : "Edit doctor";

  return (
    <section className="panel form-panel" aria-labelledby="doctor-form-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{mode === "create" ? "NEW DOCTOR" : "EDIT DOCTOR"}</p>
          <h3 id="doctor-form-title">{title}</h3>
          <p className="panel-subtitle">
            Fields marked * are required. Working hours are in the clinic&rsquo;s time zone. Use fictional details only while testing.
          </p>
        </div>
      </div>

      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate>
        {submitAttempted && errorCount > 0 && (
          <div className="form-alert" role="alert">
            Please correct the {errorCount} highlighted {errorCount === 1 ? "field" : "fields"} below.
          </div>
        )}
        {refusal && <div className="form-alert" role="alert">{refusal}</div>}

        <div className="form-grid">
          <div className="form-span-2">
            <TextField
              label="Full name" required autoFocus autoComplete="off" maxLength={100}
              hint="As it should appear on bookings, e.g. Dr. Layla Ismail." {...bind("fullName")}
            />
          </div>
          <SelectField label="Specialisation" required placeholder="Select…" options={specialtyOptions} {...bind("specialty")} />
          <TextField label="Licence number" required autoComplete="off" maxLength={30} hint="Medical registration number. Must be unique." {...bind("licenseNumber")} />
          <TextField label="Email" required type="email" inputMode="email" autoComplete="off" maxLength={254} {...bind("email")} />
          <TextField label="Phone number" required type="tel" inputMode="tel" autoComplete="off" hint="Include the country code." {...bind("phone")} />
          <TextField
            label="Qualifications" autoComplete="off" maxLength={MAX_QUALIFICATIONS_LENGTH}
            hint="Optional, e.g. MBBS, MD (Cardiology)." {...bind("qualifications")}
          />
          <TextField label="Years of experience" inputMode="numeric" autoComplete="off" maxLength={2} hint="Optional." {...bind("yearsOfExperience")} />

          <div className="form-span-2">
            <CheckboxGroupField
              label="Working days" required name="workingDays" options={WEEKDAY_OPTIONS}
              value={values.workingDays}
              error={errors.workingDays ? getDoctorErrorMessage(errors.workingDays) : undefined}
              hint="New appointments can only be booked on these days."
              onChange={(days) => update("workingDays", { ...values, workingDays: days as Weekday[] })}
              onBlur={() => handleBlur("workingDays")}
            />
          </div>
          <TextField label="Working day starts" required type="time" step={300} {...bind("workStart")} />
          <TextField label="Working day ends" required type="time" step={300} hint="Appointments must finish by this time." {...bind("workEnd")} />

          <SelectField
            label="Availability" options={AVAILABILITY_OPTIONS}
            hint="On leave pauses new bookings. Existing appointments are kept." {...bind("availability")}
          />
          {mode === "edit" && (
            <SelectField
              label="Record status" options={STATUS_OPTIONS}
              hint="Inactive doctors keep their history but can't be booked." {...bind("status")}
            />
          )}
        </div>

        {showsInactiveWarning && (
          <p className="form-warning" role="status">
            This doctor has {upcomingCount} upcoming {upcomingCount === 1 ? "appointment" : "appointments"}. They will stay
            booked; reschedule them with another doctor or cancel them on the Appointments page.
          </p>
        )}

        <div className="form-actions">
          <p className="form-legend"><span aria-hidden="true">*</span> Required</p>
          <button type="button" className="btn-secondary" onClick={handleReset}>Reset</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
          <button type="submit" className="primary-button">
            {mode === "create" ? "Add doctor" : "Save changes"}
          </button>
        </div>
      </form>
    </section>
  );
}
