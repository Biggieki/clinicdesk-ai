# ClinicDesk AI: Product Requirements

Confirmed product decisions, and the engineering rules that follow from them.
Update this file whenever a decision changes. Do not rely on chat history.

## Confirmed product decisions

| # | Area | Decision |
|---|------|----------|
| 1 | Target market | International, serving all countries. |
| 2 | Target customers | Small clinics, medium-sized clinics and large healthcare facilities. |
| 3 | Pricing model | Tiered subscriptions: Starter, Professional and Enterprise. (Limits per tier are not defined yet.) |
| 4 | Default language | English. |
| 5 | Future languages | Somali, Turkish, Arabic and others. |
| 6 | Architecture | Multi-tenant SaaS with strict clinic-level data isolation. |
| 7 | International support | Configurable currencies, time zones, date formats and localization. |
| 8 | Subscription access | A centralized, configurable plan and feature-permission system. |

## Engineering rules that follow

### Tenant isolation (decision 6)
- Every tenant-owned record carries a `clinicId` (`clinic_id` in the database).
- **Real isolation is enforced in the database**: Postgres Row Level Security on every
  table, with policies based on the signed-in user's clinic membership.
- The active clinic is resolved **on the server from the session**. Never trust a clinic
  ID sent by the browser or placed in a URL.
- Client-side scoping (for example in `usePatients`) shapes the code but is **not security**.
- The Supabase service-role key is server-only and never reaches the browser.
- Test isolation with a second tenant, not only the happy path.

### Identifiers
- `Patient.id` is an opaque UUID used as the key and, later, in URLs and the database.
- `Patient.patientNumber` (e.g. `CD-1001`) is the human-friendly ID shown to staff.
  It is unique per clinic, with its own sequence per clinic.
- Search covers the patient number, never the opaque ID.

### Internationalization (decisions 4, 5, 7)
- No hard-coded locale, time zone, currency or date format in logic. They come from
  clinic settings (`ClinicSettings` in `src/lib/tenant/current-clinic.ts`).
- Store moments as UTC timestamps; display them in the clinic's time zone.
  A calendar date (date of birth) is not a moment and is never time-zone shifted.
- Validation returns **codes**, not English sentences. Wording lives in a message table
  (`validation-messages.ts`).
- Use CSS logical properties (`inline-start`, `margin-inline`, ...) for new styles so
  layouts can mirror for right-to-left languages such as Arabic.
  Known gap: `src/app/globals.css` still uses physical `left`/`right`.
- Names are Unicode-aware. Do not assume first name / last name; use a single full name.
- Language should be a clinic/user setting, not a URL prefix.

### Plans and feature access (decisions 3, 8)
- One central configuration defines plans, features and limits. Components never
  hard-code a plan name or a limit.
- UI gating is cosmetic. **Enforcement happens on the server** (RLS and server checks).

### Healthcare data
- Plan for GDPR, KVKK, HIPAA and similar rules. Data residency (hosting region per
  tenant) must be decided before the database phase.
- Real deletion of patient records is likely restricted by retention law: prefer
  archive / soft delete plus an audit log. The demo's hard delete is for demonstration only.

## Open decisions
- Is a tenant a single clinic, or an organization with several branches?
- Data-residency strategy and Supabase region(s).
- Plan limits for Starter, Professional and Enterprise.
- Localization library and rollout (planned as its own task before Appointments).

## Appointments and the demo store (Milestone 3)

### Temporary vs. persistent storage
- All demo records (patients, appointments, doctors) live in **one place**:
  `src/lib/demo-store/demo-data-provider.tsx`, plain React state mounted in the root layout.
  It is shared so a patient registered on `/patients` can be booked on `/appointments`.
- Components only use the hooks `usePatients`, `useAppointments` and `useDoctors`.
  **When the database arrives, only the provider and those hooks change.**
  Components, validation and scheduling rules stay.

### Scheduling rules (src/features/appointments/scheduling.ts)
- A doctor cannot have two overlapping *active* appointments. Back-to-back is allowed.
- `scheduled`, `confirmed` and `completed` occupy time. `cancelled` and `no_show` free the slot.
- Changing status can re-occupy a slot (un-cancelling), so it is re-checked.
- **Database phase:** enforce this in Postgres too, with an EXCLUSION constraint on
  `(doctor_id, tstzrange(starts_at, ends_at))` for active appointments. A client-side check
  alone is not safe when two people book at the same moment.

### Time zones
- Staff enter wall-clock date and time **at the clinic**. They are converted to a UTC instant
  using the clinic's IANA time zone and stored as UTC (`timestamptz`).
- Display always converts back to the clinic's time zone. Clock-change edge cases are handled:
  a skipped time is rejected, a repeated time resolves to its first occurrence.

### Patients and appointments
- Appointments reference `Patient.id` and `Doctor.id` (opaque UUIDs), never display numbers.
- **Demo behaviour:** deleting a patient also deletes their appointments (after a warning).
  **Real system:** archive (soft-delete) patients with history, keep an audit log, and
  restrict hard deletion with a foreign key. Retention law usually requires it.

## Doctors and staff (Milestone 4)

### Data
- Doctors and staff live in the same demo store as patients and appointments
  (`allDoctors`, `allStaff` in `src/lib/demo-store/demo-data-provider.tsx`).
- Hooks: `useDoctors` (read-only list, all statuses, used by Appointments and the dashboard),
  `useManageDoctors` (the /doctors page), `useStaff` (the /staff page).
- A doctor has: name, specialisation, email, phone, licence number, optional qualifications and
  years of experience, working days, working hours (wall-clock "HH:mm" at the clinic),
  availability (`available` / `on_leave`) and record status (`active` / `inactive`).
- Email and licence number are unique per clinic (licence compared without case, spaces or
  separators). Staff email is unique per clinic. **Database phase:** unique indexes.
- The five Milestone 3 doctor IDs are unchanged, so every sample appointment still points at
  the right doctor.

### Booking rules (src/features/appointments/scheduling.ts, `checkDoctorAvailability`)
- A new upcoming booking needs a doctor who is **active**, **not on leave**, working on that
  **day**, and whose **working hours contain the whole appointment** (start and end).
- The rule runs when a booking is created, moved, given another doctor, given another length,
  or brought back from cancelled / no-show. It does **not** run for confirming, completing,
  marking no-show, or editing only the reason, so deactivating a doctor never blocks work on
  existing appointments or rewrites history.
- The double-booking rule is unchanged.

### Removing doctors and staff
- A doctor with **any** appointment (any status) cannot be deleted, only deactivated.
  Deactivating keeps every appointment as it is and warns about upcoming ones, which staff
  reschedule with another doctor or cancel. A doctor with no appointments can be deleted.
  **Database phase:** foreign key `appointments.doctor_id` with `ON DELETE RESTRICT`.
- Staff are not referenced by other records, so they can be deleted (after a confirmation that
  suggests Inactive instead) or set to Active / On leave / Inactive.

### Tests
- `npm test` runs the vitest suite in `tests/` (dev-only dependencies: vitest, jsdom,
  Testing Library). It includes the Milestone 3 suites unchanged.

## Current phase
Milestone 4: Doctors and staff (demo data only). **Not yet built**: authentication, billing,
database and migrations, AI features, plan enforcement, translations, staff roles/permissions,
doctor schedules with breaks or per-day hours.
