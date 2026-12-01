"use client";

import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

interface FieldMeta {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

interface FieldShellProps extends FieldMeta {
  id: string;
  children: ReactNode;
}

function FieldShell({ id, label, error, hint, required, children }: FieldShellProps) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
        {required && <span className="field-required" aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

/** ARIA wiring shared by every control: invalid state + hint/error descriptions. */
function controlProps(id: string, { error, hint, required }: FieldMeta) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return {
    id,
    className: "field-control",
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": describedBy || undefined,
    "aria-required": required ? (true as const) : undefined,
  };
}

type TextFieldProps = FieldMeta & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "required">;

export function TextField({ label, error, hint, required, ...input }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      <input {...controlProps(id, { label, error, hint, required })} {...input} />
    </FieldShell>
  );
}

interface SelectOption {
  value: string;
  label: string;
  /** Shown but not selectable, e.g. a doctor who is on leave. */
  disabled?: boolean;
}

type SelectFieldProps = FieldMeta &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "required"> & {
    options: readonly SelectOption[];
    placeholder?: string;
  };

export function SelectField({
  label, error, hint, required, options, placeholder, ...select
}: SelectFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      <select {...controlProps(id, { label, error, hint, required })} {...select}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
        ))}
      </select>
    </FieldShell>
  );
}

interface CheckboxGroupFieldProps {
  label: string;
  /** Used as the checkboxes' `name`. */
  name: string;
  options: readonly SelectOption[];
  /** Values that are ticked. */
  value: readonly string[];
  onChange: (next: string[]) => void;
  onBlur?: () => void;
  error?: string;
  hint?: string;
  required?: boolean;
}

/**
 * A set of checkboxes inside a <fieldset>, so screen readers announce the
 * group label ("Working days") with each box. Ticked values keep the order
 * of `options`. Every box is marked invalid while there is an error, so the
 * "focus the first problem" logic of the forms lands on the first one.
 */
export function CheckboxGroupField({
  label, name, options, value, onChange, onBlur, error, hint, required,
}: CheckboxGroupFieldProps) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  function toggle(optionValue: string, checked: boolean) {
    const set = new Set(value);
    if (checked) set.add(optionValue);
    else set.delete(optionValue);
    onChange(options.map((option) => option.value).filter((v) => set.has(v)));
  }

  return (
    <fieldset className="field checkbox-group" aria-describedby={describedBy}>
      <legend className="field-label">
        {label}
        {required && <span className="field-required" aria-hidden="true"> *</span>}
      </legend>
      <div className="checkbox-options">
        {options.map((option) => (
          <label key={option.value} className="checkbox-option">
            <input
              type="checkbox"
              name={name}
              value={option.value}
              checked={value.includes(option.value)}
              disabled={option.disabled}
              aria-invalid={error ? true : undefined}
              onChange={(event) => toggle(option.value, event.target.checked)}
              onBlur={onBlur}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </fieldset>
  );
}
