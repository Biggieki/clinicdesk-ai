export interface Doctor {
  /** Opaque unique identifier (UUID). */
  id: string;
  /** The clinic (tenant) the doctor works for. */
  clinicId: string;
  /** Display name including title, e.g. "Dr. Layla Ismail". */
  fullName: string;
  specialty: string;
}
