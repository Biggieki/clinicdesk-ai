"use client";

import {
  createContext,
  useContext,
  useMemo,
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
    }),
    [allPatients, allAppointments, allDoctors, allStaff],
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
