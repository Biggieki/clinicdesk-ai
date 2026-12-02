"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { SelectField, TextField } from "@/components/ui/form-fields";
import type { Doctor } from "@/features/doctors/types";
import { doctorStateLabel, formatSchedule } from "@/features/doctors/utils";
import type { Patient } from "@/features/patients/types";
import { isArchived, isPatientBookable } from "@/features/patients/utils";
import type { ClinicSettings } from "@/lib/tenant/current-clinic";
import {
  DURATION_OPTIONS,
  MAX_REASON_LENGTH,
  type Appointment,
  type AppointmentDetails,
  type AppointmentError,
  type AppointmentFormErrors,
  type AppointmentFormValues,
  type AppointmentStatus,
} from "../types";
import { isBookable } from "../scheduling";
import { fieldForCode, parseAppointmentForm, type AppointmentFormContext } from "../validation";
import { getAppointmentErrorMessage } from "../validation-messages";

interface AppointmentFormProps {
  mode: "create" | "edit";
  /** Starting values. "Reset" returns the form to exactly these. */
  initialValues: AppointmentFormValues;
  patients: readonly Patient[];
  /** ALL of the clinic's doctors, including inactive ones (an old booking may point at one). */
  doctors: readonly Doctor[];
  /** This clinic's appointments, for the double-booking check. */
  appointments: readonly Appointment[];
  settings: ClinicSettings;
  /** The status the appointment has (or will have). Only active ones can double-book. */
  status: AppointmentStatus;
  /** Editing only: the appointment being edited. */
  editing?: Appointment;
  /**
   * Called with valid data. Returns an error when the data layer refused it
   * (for example the slot was taken a moment ago), or null on success.
   */
  onSubmit: (data: AppointmentDetails) => AppointmentError | null;
  onClose: () => void;
}

type ChangeTarget = HTMLInputElement | HTMLSelectElement;

/** Fields whose values decide whether the doctor is free. */
const SCHEDULE_FIELDS: ReadonlyArray<keyof AppointmentFormValues> = ["doctorId", "date", "time", "durationMinutes"];

const DURATION_SELECT_OPTIONS = DURATION_OPTIONS.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} minutes`,
}));

/** Which field a data-layer error belongs to (null = show it in the banner only). */
function fieldForError(error: AppointmentError): keyof AppointmentFormValues | null {
  return error.code === "appointment.notFound" ? null : fieldForCode(error.code);
}

/** Codes meaning "this doctor can't take this booking", named in the banner like a clash. */
const AVAILABILITY_CODES: ReadonlyArray<AppointmentError["code"]> = [
  "doctorId.inactive", "doctorId.onLeave", "date.notWorkingDay", "time.outsideWorkingHours",
];

/**
 * One form for booking and editing an appointment.
 *
 * The date and time typed here are wall-clock values at the clinic; they are
 * converted to a UTC instant using the clinic's time zone (see validation.ts).
 * Validation timing matches the patient form: on blur, live once an error is
 * showing, and in full on submit, moving focus to the first problem.
 */
export function AppointmentForm({
  mode, initialValues, patients, doctors, appointments, settings, status, editing, onSubmit, onClose,
}: AppointmentFormProps) {
  const [values, setValues] = useState<AppointmentFormValues>(initialValues);
  const [errors, setErrors] = useState<AppointmentFormErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // Only active patients can be picked for a new booking. Inactive patients are listed but
  // disabled, so staff can see why they can't be chosen. Archived patients are hidden. The
  // patient an existing booking already has is always shown (otherwise the field would look empty).
  const patientOptions = [...patients]
    .filter((patient) => !isArchived(patient) || patient.id === editing?.patientId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
    .map((patient) => {
      const state = isArchived(patient) ? "archived" : patient.status === "inactive" ? "inactive" : "";
      return {
        value: patient.id,
        label: `${patient.fullName} (${patient.patientNumber})${state ? ` (${state})` : ""}`,
        disabled: !isPatientBookable(patient) && patient.id !== editing?.patientId,
      };
    });
  const hasBookablePatient = patients.some(isPatientBookable);
  // Only bookable doctors can be picked. Doctors on leave are listed but disabled, so staff
  // can see why they're missing. Inactive doctors are hidden, except the one an
  // existing booking already has (otherwise the field would look empty).
  const doctorOptions = doctors
    .filter((doctor) => doctor.status === "active" || doctor.id === editing?.doctorId)
    .map((doctor) => {
      const state = doctorStateLabel(doctor);
      return {
        value: doctor.id,
        label: `${doctor.fullName} · ${doctor.specialty}${state ? ` (${state})` : ""}`,
        disabled: !isBookable(doctor) && doctor.id !== editing?.doctorId,
      };
    });
  const selectedDoctor = doctors.find((doctor) => doctor.id === values.doctorId);
  const doctorHint = selectedDoctor
    ? `Works ${formatSchedule(selectedDoctor, settings)}.`
    : undefined;

  /** Built inside event handlers only, so "now" is read at the moment of the click. */
  function validate(next: AppointmentFormValues) {
    const ctx: AppointmentFormContext = {
      timeZone: settings.timeZone,
      now: new Date(),
      patientIds: new Set(patients.map((patient) => patient.id)),
      doctorIds: new Set(doctors.map((doctor) => doctor.id)),
      appointments,
      status,
      editingId: editing?.id,
      originalStartsAt: editing?.startsAt,
      patients,
      originalPatientId: editing?.patientId,
      doctors,
      originalDoctorId: editing?.doctorId,
      originalDurationMinutes: editing?.durationMinutes,
    };
    return parseAppointmentForm(next, ctx);
  }

  function handleChange(field: keyof AppointmentFormValues, event: ChangeEvent<ChangeTarget>) {
    const next = { ...values, [field]: event.target.value } as AppointmentFormValues;
    setValues(next);

    const result = validate(next);
    const fresh: AppointmentFormErrors = result.success ? {} : result.errors;
    if (submitAttempted) {
      setErrors(fresh);
    } else {
      // Re-check this field, and the time field too: "doctor is busy" depends on all of them.
      const recheckTime = Boolean(errors[field] || (errors.time && SCHEDULE_FIELDS.includes(field)));
      // "Doesn't work on this day" / "is on leave" also depend on the other schedule
      // fields, so doctor, date and time errors that are already showing are refreshed too.
      const refreshShown = SCHEDULE_FIELDS.includes(field) && Boolean(errors.doctorId || errors.date || errors.time);
      if (recheckTime || refreshShown) {
        setErrors((current) => {
          const next: AppointmentFormErrors = { ...current };
          if (recheckTime) {
            next[field] = fresh[field];
            next.time = fresh.time;
          }
          for (const shown of ["doctorId", "date", "time"] as const) {
            if (current[shown]) next[shown] = fresh[shown];
          }
          return next;
        });
      }
    }
  }

  function handleBlur(field: keyof AppointmentFormValues) {
    const result = validate(values);
    const fresh: AppointmentFormErrors = result.success ? {} : result.errors;
    setErrors((current) => ({ ...current, [field]: fresh[field] }));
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
      setErrors(field ? { [field]: refused } : {});
      focusFirstProblem();
      return;
    }
    setErrors({});
  }

  function handleReset() {
    setValues(initialValues);
    setErrors({});
    setSubmitAttempted(false);
    formRef.current?.querySelector<HTMLElement>("select")?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  /** Props every field needs, so each field below stays one line. */
  const bind = (field: keyof AppointmentFormValues) => ({
    name: field,
    value: values[field],
    error: errors[field] ? getAppointmentErrorMessage(errors[field], settings) : undefined,
    onChange: (event: ChangeEvent<ChangeTarget>) => handleChange(field, event),
    onBlur: () => handleBlur(field),
  });

  const errorCount = Object.values(errors).filter(Boolean).length;
  const hasConflict = Object.values(errors).some((error) => error?.code === "slot.conflict");
  const unavailable = Object.values(errors).some((error) => error && AVAILABILITY_CODES.includes(error.code));
  const title = mode === "create" ? "New appointment" : "Edit appointment";

  return (
    <section className="panel form-panel" aria-labelledby="appointment-form-title">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{mode === "create" ? "NEW BOOKING" : "EDIT BOOKING"}</p>
          <h3 id="appointment-form-title">{title}</h3>
          <p className="panel-subtitle">
            Fields marked * are required. Date and time are in the clinic&rsquo;s time zone ({settings.timeZone}).
          </p>
        </div>
      </div>

      {mode === "create" && !hasBookablePatient && (
        <div className="form-alert" role="status">
          There are no active patients to book. <Link href="/patients">Register a patient</Link> first, then come back to book.
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} onKeyDown={handleKeyDown} noValidate>
        {submitAttempted && errorCount > 0 && (
          <div className="form-alert" role="alert">
            Please correct the {errorCount} highlighted {errorCount === 1 ? "field" : "fields"} below.
            {/* A clash is the one error the person can't spot by looking at their own input, so name it here too. */}
            {hasConflict && " This doctor already has an appointment during this time. See the Time field."}
            {!hasConflict && unavailable && " The selected doctor can't take this booking. The highlighted field explains why."}
          </div>
        )}

        <div className="form-grid">
          <div className="form-span-2">
            <SelectField label="Patient" required autoFocus placeholder="Select a patient…" options={patientOptions} {...bind("patientId")} />
          </div>
          <div className="form-span-2">
            <SelectField label="Doctor" required placeholder="Select a doctor…" options={doctorOptions} hint={doctorHint} {...bind("doctorId")} />
          </div>
          <TextField label="Date" required type="date" {...bind("date")} />
          <TextField label="Time" required type="time" step={300} {...bind("time")} />
          <SelectField label="Duration" required options={DURATION_SELECT_OPTIONS} {...bind("durationMinutes")} />
          <TextField
            label="Reason for visit" autoComplete="off" maxLength={MAX_REASON_LENGTH}
            hint="Optional." {...bind("reason")}
          />
        </div>

        <div className="form-actions">
          <p className="form-legend"><span aria-hidden="true">*</span> Required</p>
          <button type="button" className="btn-secondary" onClick={handleReset}>Reset</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
          <button type="submit" className="primary-button">
            {mode === "create" ? "Book appointment" : "Save changes"}
          </button>
        </div>
      </form>
    </section>
  );
}
