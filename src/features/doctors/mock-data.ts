import { DEMO_CLINIC } from "@/lib/tenant/current-clinic";
import type { Doctor } from "./types";

/**
 * FICTIONAL demonstration doctors. None of these people exist.
 * Emails use the reserved example.com domain and phone numbers the
 * non-routable "+000" prefix. Licence numbers are made up.
 *
 * IDs are fixed (not random) so the sample data is identical on every load.
 * The first five IDs are unchanged since Milestone 3: the sample appointments
 * point at them, so they must never change.
 *
 * Working days and hours are chosen so that every sample appointment falls
 * inside its doctor's schedule.
 */
const clinicId = DEMO_CLINIC.id;

export const MOCK_DOCTORS: Doctor[] = [
  {
    id: "cf46640b-a310-570a-80d2-c7f5b687c0f6", clinicId, fullName: "Dr. Layla Ismail", specialty: "General Practice",
    email: "layla.ismail@example.com", phone: "+000 555 0201", licenseNumber: "MED-20431",
    qualifications: "MBBS", yearsOfExperience: 9,
    workingDays: ["sat", "sun", "mon", "tue", "wed", "thu"], workingHours: { start: "08:00", end: "16:00" },
    availability: "available", status: "active",
  },
  {
    id: "95ab49ab-1848-565d-82cc-648f3657df26", clinicId, fullName: "Dr. Mohamed Abdillahi", specialty: "Pediatrics",
    email: "mohamed.abdillahi@example.com", phone: "+000 555 0202", licenseNumber: "MED-18820",
    qualifications: "MBBS, MD (Pediatrics)", yearsOfExperience: 14,
    workingDays: ["sat", "sun", "mon", "tue", "wed"], workingHours: { start: "08:30", end: "14:30" },
    availability: "available", status: "active",
  },
  {
    id: "f8762a82-c422-5fdc-9b44-95281ace1d45", clinicId, fullName: "Dr. Amina Yusuf", specialty: "Cardiology",
    email: "amina.yusuf@example.com", phone: "+000 555 0203", licenseNumber: "MED-15507",
    qualifications: "MBBS, MD (Cardiology)", yearsOfExperience: 18,
    workingDays: ["mon", "tue", "wed", "thu", "fri"], workingHours: { start: "09:00", end: "17:00" },
    availability: "available", status: "active",
  },
  {
    id: "b960ce90-0be4-55fd-92a1-e7f941aed4a0", clinicId, fullName: "Dr. Hassan Warsame", specialty: "Dermatology",
    email: "hassan.warsame@example.com", phone: "+000 555 0204", licenseNumber: "MED-22914",
    qualifications: "MBBS, Dip. Dermatology", yearsOfExperience: 6,
    workingDays: ["sat", "mon", "wed", "thu"], workingHours: { start: "09:00", end: "13:00" },
    availability: "available", status: "active",
  },
  {
    id: "26c7a143-f449-5a5d-99e0-ac102e083306", clinicId, fullName: "Dr. Zeynep Kaya", specialty: "Dentistry",
    email: "zeynep.kaya@example.com", phone: "+000 555 0205", licenseNumber: "DEN-04112",
    qualifications: "DDS", yearsOfExperience: 11,
    workingDays: ["sat", "sun", "mon", "thu"], workingHours: { start: "10:00", end: "18:00" },
    availability: "available", status: "active",
  },
  {
    id: "5d0f3c1e-6b7a-5e2d-9c48-1a3b5e7f9d02", clinicId, fullName: "Dr. Faisal Noor", specialty: "Orthopedics",
    email: "faisal.noor@example.com", phone: "+000 555 0206", licenseNumber: "MED-19376",
    qualifications: "MBBS, MS (Orthopedics)", yearsOfExperience: 12,
    workingDays: ["sun", "tue", "wed"], workingHours: { start: "09:00", end: "15:00" },
    availability: "on_leave", status: "active",
  },
  {
    id: "a7c2e9f4-3d18-5b6a-8e0f-2c4d6b8a0e13", clinicId, fullName: "Dr. Ifrah Jama", specialty: "Ophthalmology",
    email: "ifrah.jama@example.com", phone: "+000 555 0207", licenseNumber: "MED-11268",
    qualifications: "MBBS, MS (Ophthalmology)", yearsOfExperience: 21,
    workingDays: ["sat", "mon"], workingHours: { start: "08:00", end: "12:00" },
    availability: "available", status: "inactive",
  },
];
