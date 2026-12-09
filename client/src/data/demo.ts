import type { Role } from "@/types";

/**
 * Configuration + shared types only. The dashboards no longer read any
 * in-memory demo data — they fetch from the Express + MongoDB API.
 */

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super Admin",
  hospital_admin: "Hospital Admin",
  doctor: "Doctor",
  nurse: "Nurse",
  patient: "Patient",
  lab_staff: "Laboratory Staff",
  pharmacist: "Pharmacist",
  caregiver: "Caregiver",
};

export const ROLE_DASHBOARD_PATHS: Record<Role, string> = {
  super_admin: "/app/super-admin",
  hospital_admin: "/app/hospital-admin",
  doctor: "/app/doctor",
  nurse: "/app/nurse",
  patient: "/app/patient",
  lab_staff: "/app/lab",
  pharmacist: "/app/pharmacy",
  caregiver: "/app/caregiver",
};

/**
 * Seeded demo accounts (created by server/scripts/seed.js). Used only for the
 * one-click role sign-in on the login page — these call the real /auth/login.
 */
export const QUICK_LOGIN_PASSWORD = "Demo@1234";

export const QUICK_LOGIN: { role: Role; email: string }[] = [
  { role: "super_admin", email: "superadmin@medicure.ai" },
  { role: "hospital_admin", email: "admin@carehospital.in" },
  { role: "doctor", email: "doctor@carehospital.in" },
  { role: "nurse", email: "nurse@carehospital.in" },
  { role: "patient", email: "patient@demo.in" },
  { role: "lab_staff", email: "lab@carehospital.in" },
  { role: "pharmacist", email: "pharma@carehospital.in" },
  { role: "caregiver", email: "caregiver@demo.in" },
];

// ---- Shared types used to derive stats/charts from real API data ----

export interface Stat {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down" | "neutral";
  icon: string;
}

export interface ChartPoint {
  label: string;
  value: number;
  value2?: number;
}
