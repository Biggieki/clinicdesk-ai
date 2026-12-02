/**
 * PLACEHOLDER for the active clinic (tenant).
 *
 * ClinicDesk AI is multi-tenant: every record belongs to exactly one clinic,
 * and a clinic must never see another clinic's data. There is no login or
 * database yet, so this file returns one fictional demo clinic.
 *
 * ┌ This is NOT a security boundary. ───────────────────────────────────────┐
 * │ Real isolation will come from the database (Postgres Row Level Security │
 * │ on a clinic_id column) and from resolving the clinic on the SERVER from  │
 * │ the signed-in user's membership. The authentication phase replaces       │
 * │ getCurrentClinic() with that lookup. Never trust a clinic ID sent by the │
 * │ browser or placed in a URL.                                              │
 * └──────────────────────────────────────────────────────────────────────────┘
 */

export type DateFormatStyle = "short" | "medium" | "long";

/** Per-clinic regional settings. Formatting code reads these; it never hard-codes a locale. */
export interface ClinicSettings {
  /** BCP 47 language tag that decides number/date conventions, e.g. "en-US", "tr-TR", "ar". */
  locale: string;
  /** IANA time zone used to display moments in time, e.g. "Africa/Mogadishu". */
  timeZone: string;
  /** How long dates are written. The locale decides the order and wording. */
  dateFormat: DateFormatStyle;
}

export interface Clinic {
  /** Opaque tenant identifier. Becomes clinic_id in the database. */
  id: string;
  name: string;
  locationLabel: string;
  settings: ClinicSettings;
}

/** Fictional demo clinic. */
export const DEMO_CLINIC: Clinic = {
  id: "clinic_demo_001",
  name: "Central Clinic",
  locationLabel: "Hargeisa workspace",
  settings: {
    locale: "en-US",
    timeZone: "Africa/Mogadishu",
    dateFormat: "medium",
  },
};

/**
 * A second fictional clinic in a DIFFERENT time zone. It has no sample
 * records and is not shown anywhere in the app: it exists so tests (and the
 * future clinic switcher) can prove that each clinic's rules use that clinic's
 * own settings, never the current clinic's.
 */
export const SECOND_DEMO_CLINIC: Clinic = {
  id: "clinic_demo_002",
  name: "Harbour Clinic",
  locationLabel: "Toronto workspace",
  settings: {
    locale: "en-CA",
    timeZone: "America/Toronto",
    dateFormat: "medium",
  },
};

/**
 * Every clinic the demo knows about. Database phase: this becomes a lookup in
 * the clinics table (the clinic's time zone is a column there).
 */
export const DEMO_CLINICS: readonly Clinic[] = [DEMO_CLINIC, SECOND_DEMO_CLINIC];

/** The clinic with this ID, or undefined if there is none. */
export function findClinic(clinicId: string): Clinic | undefined {
  return DEMO_CLINICS.find((clinic) => clinic.id === clinicId);
}

/**
 * The IANA time zone of the clinic with this ID.
 *
 * Throws for an unknown clinic instead of quietly borrowing another clinic's
 * time zone: a wrong time zone would silently shift working hours and
 * "is this in the past?" checks by several hours.
 */
export function clinicTimeZone(clinicId: string): string {
  const clinic = findClinic(clinicId);
  if (!clinic) throw new Error(`Unknown clinic "${clinicId}": its time zone can't be determined.`);
  return clinic.settings.timeZone;
}

/**
 * Returns the clinic the current user is working in.
 * Synchronous today. Once it reads the session it becomes async/dynamic and
 * callers will need a <Suspense> boundary (Next.js Cache Components rule).
 */
export function getCurrentClinic(): Clinic {
  return DEMO_CLINIC;
}
