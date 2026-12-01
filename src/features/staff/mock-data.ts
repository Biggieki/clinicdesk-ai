import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import type { StaffMember } from "./types";

/**
 * FICTIONAL demonstration staff. None of these people exist.
 * Emails use the reserved example.com domain and phone numbers the
 * non-routable "+000" prefix. IDs are fixed so the data is the same on every load.
 */
const clinicId = DEMO_CLINIC.id;

export const MOCK_STAFF: StaffMember[] = [
  {
    id: "0b6f1d2e-8a34-5c7b-9e10-4f2a6c8e0b11", clinicId, fullName: "Nimco Farah", jobTitle: "Receptionist",
    department: "Front Desk", email: "nimco.farah@example.com", phone: "+000 555 0301",
    employmentType: "full_time", employmentStatus: "active", startDate: "2023-02-01",
  },
  {
    id: "1c7a2e3f-9b45-5d8c-8f21-5a3b7d9f1c22", clinicId, fullName: "Abdirahman Said", jobTitle: "Senior Nurse",
    department: "Nursing", email: "abdirahman.said@example.com", phone: "+000 555 0302",
    employmentType: "full_time", employmentStatus: "active", startDate: "2021-06-15",
  },
  {
    id: "2d8b3f40-ac56-5e9d-9a32-6b4c8ea02d33", clinicId, fullName: "Hibo Aden", jobTitle: "Nurse",
    department: "Nursing", email: "hibo.aden@example.com", phone: "+000 555 0303",
    employmentType: "part_time", employmentStatus: "on_leave", startDate: "2024-01-08",
  },
  {
    id: "3e9c4051-bd67-5fae-8b43-7c5d9fb13e44", clinicId, fullName: "Kemal Aydın", jobTitle: "Lab Technician",
    department: "Laboratory", email: "kemal.aydin@example.com", phone: "+000 555 0304",
    employmentType: "full_time", employmentStatus: "active", startDate: "2022-09-01",
  },
  {
    id: "4fad5162-ce78-5abf-9c54-8d6eaac24f55", clinicId, fullName: "Sagal Mohamud", jobTitle: "Pharmacist",
    department: "Pharmacy", email: "sagal.mohamud@example.com", phone: "+000 555 0305",
    employmentType: "contract", employmentStatus: "active", startDate: "2025-03-10",
  },
  {
    id: "5abe6273-df89-5bc0-8d65-9e7fbbd35a66", clinicId, fullName: "Yusuf Hersi", jobTitle: "Clinic Manager",
    department: "Administration", email: "yusuf.hersi@example.com", phone: "+000 555 0306",
    employmentType: "full_time", employmentStatus: "active", startDate: "2020-11-02",
  },
  {
    id: "6bcf7384-e09a-5cd1-9e76-af80ccd46b77", clinicId, fullName: "Ladan Osman", jobTitle: "Billing Officer",
    department: "Finance", email: "ladan.osman@example.com", phone: "+000 555 0307",
    employmentType: "part_time", employmentStatus: "inactive", startDate: "2022-04-18",
  },
];
