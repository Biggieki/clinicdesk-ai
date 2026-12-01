import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import type { Doctor } from "./types";

/**
 * FICTIONAL demonstration doctors. None of these people exist.
 * IDs are fixed (not random) so the sample data is identical on every load.
 * There is no doctor management screen yet; these records are read-only.
 */
const clinicId = DEMO_CLINIC.id;

export const MOCK_DOCTORS: Doctor[] = [
  { id: "cf46640b-a310-570a-80d2-c7f5b687c0f6", clinicId, fullName: "Dr. Layla Ismail", specialty: "General Practice" },
  { id: "95ab49ab-1848-565d-82cc-648f3657df26", clinicId, fullName: "Dr. Mohamed Abdillahi", specialty: "Pediatrics" },
  { id: "f8762a82-c422-5fdc-9b44-95281ace1d45", clinicId, fullName: "Dr. Amina Yusuf", specialty: "Cardiology" },
  { id: "b960ce90-0be4-55fd-92a1-e7f941aed4a0", clinicId, fullName: "Dr. Hassan Warsame", specialty: "Dermatology" },
  { id: "26c7a143-f449-5a5d-99e0-ac102e083306", clinicId, fullName: "Dr. Zeynep Kaya", specialty: "Dentistry" },
];
