"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { MOCK_APPOINTMENTS } from "@/features/appointments/mock-data";
import type { Appointment } from "@/features/appointments/types";
import { MOCK_DOCTORS } from "@/features/doctors/mock-data";
import type { Doctor } from "@/features/doctors/types";
import { MOCK_PATIENTS } from "@/features/patients/mock-data";
import type { Patient } from "@/features/patients/types";
import { highestPatientNumber, nextPatientNumber } from "@/features/patients/utils";
import { MOCK_STAFF } from "@/features/staff/mock-data";
import type { StaffMember } from "@/features/staff/types";

/**
 * ┌ TEMPORARY STORAGE: DEMO ONLY ─────────────────────────────────────────────┐
 * │ This provider is the ONLY place where demo records live. They are plain    │
 * │ React state, shared by every page, so a patient registered on /patients    │
 * │ or a doctor added on /doctors can be booked on /appointments. They are     │
 * │ NOT saved anywhere: a full page reload restores the sample data.           │
 * │                                                                            │
 * │ Future persistent storage: when the database phase starts, delete this     │
 * │ provider and change the data hooks (usePatients, useAppointments,          │
 * │ useDoctors, useManageDoctors, useStaff) to read and write Supabase         │
 * │ instead. Components, validation and scheduling rules do not change.        │
 * │ Mounted once in the root layout, which Next.js keeps alive while people    │
 * │ navigate between pages.                                                    │
 * └────────────────────────────────────────────────────────────────────────────┘
 *
 * It holds every clinic's records. Hooks do the per-clinic filtering, which is
 * NOT a security boundary: real isolation is Row Level Security in the database.
 *
 * It also keeps, per clinic, the highest Patient ID number ever handed out
 * (like a database sequence), so a number is never given to a second patient,
 * even if the first record is archived or removed.
 */

interface DemoDataValue {
  allPatients: Patient[];
  setAllPatients: Dispatch<SetStateAction<Patient[]>>;
  allAppointments: Appointment[];
  setAllAppointments: Dispatch<SetStateAction<Appointment[]>>;
  allDoctors: Doctor[];
  setAllDoctors: Dispatch<SetStateAction<Doctor[]>>;
  allStaff: StaffMember[];
  setAllStaff: Dispatch<SetStateAction<StaffMember[]>>;
  /** Hands out the next Patient ID for this clinic ("CD-1011"). Each number is issued once only. */
  issuePatientNumber: (clinicId: string) => string;
}

const DemoDataContext = createContext<DemoDataValue | null>(null);

interface DemoDataProviderProps {
  children: ReactNode;
  /** Overrides exist so tests can start from specific data. */
  initialPatients?: readonly Patient[];
  initialAppointments?: readonly Appointment[];
  initialDoctors?: readonly Doctor[];
  initialStaff?: readonly StaffMember[];
}

export function DemoDataProvider({
  children,
  initialPatients = MOCK_PATIENTS,
  initialAppointments = MOCK_APPOINTMENTS,
  initialDoctors = MOCK_DOCTORS,
  initialStaff = MOCK_STAFF,
}: DemoDataProviderProps) {
  const [allPatients, setAllPatients] = useState<Patient[]>(() => [...initialPatients]);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>(() => [...initialAppointments]);
  const [allDoctors, setAllDoctors] = useState<Doctor[]>(() => [...initialDoctors]);
  const [allStaff, setAllStaff] = useState<StaffMember[]>(() => [...initialStaff]);

  // Per clinic: the highest Patient ID number issued so far. A ref, not state:
  // it never changes what is on screen, and it must update immediately so two
  // registrations in a row can't receive the same number.
  const lastIssuedNumbers = useRef(new Map<string, number>());
  const issuePatientNumber = useCallback(
    (clinicId: string): string => {
      const clinicPatients = allPatients.filter((patient) => patient.clinicId === clinicId);
      const lastIssued = lastIssuedNumbers.current.get(clinicId);
      const patientNumber = nextPatientNumber(clinicPatients, lastIssued);
      lastIssuedNumbers.current.set(clinicId, highestPatientNumber(clinicPatients, lastIssued) + 1);
      return patientNumber;
    },
    [allPatients],
  );

  const value = useMemo<DemoDataValue>(
    () => ({
      allPatients,
      setAllPatients,
      allAppointments,
      setAllAppointments,
      allDoctors,
      setAllDoctors,
      allStaff,
      setAllStaff,
      issuePatientNumber,
    }),
    [allPatients, allAppointments, allDoctors, allStaff, issuePatientNumber],
  );

  return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}

export function useDemoData(): DemoDataValue {
  const context = useContext(DemoDataContext);
  if (!context) {
    throw new Error("useDemoData must be used inside <DemoDataProvider> (mounted in the root layout).");
  }
  return context;
}
