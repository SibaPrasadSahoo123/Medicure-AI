import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Building2,
  Users,
  ShieldCheck,
  Settings,
  Stethoscope,
  CalendarDays,
  ClipboardList,
  FileText,
  FlaskConical,
  Pill,
  CreditCard,
  Receipt,
  HeartPulse,
  CalendarClock,
  BellRing,
  HeartHandshake,
  History,
  FolderLock,
  ListChecks,
  ClipboardCheck,
  Activity,
  Percent,
} from "lucide-react";
import type { Role } from "@/types";

export interface NavGroup {
  label: string;
  items: NavEntry[];
}

export interface NavEntry {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: string;
}

// Centralised, functional navigation per role. Every entry routes somewhere.
export const NAV_BY_ROLE: Record<Role, NavGroup[]> = {
  super_admin: [
    {
      label: "Overview",
      items: [
        { label: "Dashboard", to: "/app/super-admin/dashboard", icon: LayoutDashboard },
        { label: "Hospitals", to: "/app/super-admin/hospitals", icon: Building2 },
        { label: "Approvals", to: "/app/super-admin/approvals", icon: ClipboardCheck },
      ],
    },
    {
      label: "Platform",
      items: [
        { label: "Users",       to: "/app/super-admin/users",       icon: Users },
        { label: "Audit Logs",  to: "/app/super-admin/audit-logs",  icon: ShieldCheck },
        { label: "Payments",    to: "/app/super-admin/payments",    icon: CreditCard },
        { label: "Commission",  to: "/app/super-admin/commissions", icon: Percent },
        { label: "Settings",    to: "/app/super-admin/settings",    icon: Settings },
      ],
    },
  ],
  hospital_admin: [
    {
      label: "Overview",
      items: [
        { label: "Dashboard", to: "/app/hospital-admin/dashboard", icon: LayoutDashboard },
        { label: "Analytics", to: "/app/hospital-admin/analytics", icon: HeartPulse },
      ],
    },
    {
      label: "Management",
      items: [
        { label: "Staff", to: "/app/hospital-admin/staff", icon: Stethoscope },
        { label: "Departments", to: "/app/hospital-admin/departments", icon: FolderLock },
        { label: "Schedules", to: "/app/hospital-admin/schedules", icon: CalendarDays },
        { label: "Appointments", to: "/app/hospital-admin/appointments", icon: ClipboardList },
        { label: "Payments", to: "/app/hospital-admin/payments", icon: CreditCard },
      ],
    },
  ],
  doctor: [
    {
      label: "Overview",
      items: [
        { label: "Dashboard", to: "/app/doctor/dashboard", icon: LayoutDashboard },
        { label: "Queue", to: "/app/doctor/queue", icon: ListChecks },
      ],
    },
    {
      label: "Clinical",
      items: [
        { label: "Consultations", to: "/app/doctor/consultations", icon: ClipboardList },
        { label: "Prescriptions", to: "/app/doctor/prescriptions", icon: FileText },
        { label: "Lab Orders", to: "/app/doctor/lab-orders", icon: FlaskConical },
        { label: "AI Summaries", to: "/app/doctor/ai-summaries", icon: HeartHandshake },
        { label: "History", to: "/app/doctor/history", icon: History },
      ],
    },
  ],
  nurse: [
    {
      label: "Ward",
      items: [
        { label: "Dashboard", to: "/app/nurse/dashboard", icon: LayoutDashboard },
        { label: "My Patients", to: "/app/nurse/patients", icon: Users },
        { label: "Vitals", to: "/app/nurse/vitals", icon: HeartPulse },
        { label: "Medication Rounds", to: "/app/nurse/medications", icon: Pill },
      ],
    },
  ],
  patient: [
    {
      label: "Health",
      items: [
        { label: "Dashboard",           to: "/app/patient/dashboard",         icon: LayoutDashboard },
        { label: "Medical History",     to: "/app/patient/medical-history",   icon: ClipboardList },
        { label: "Book Appointment",    to: "/app/patient/book",              icon: CalendarDays },
        { label: "Records",             to: "/app/patient/records",           icon: FileText },
        { label: "AI Summary",          to: "/app/patient/ai-upload",         icon: HeartHandshake },
        { label: "Health Analytics",    to: "/app/patient/health-analytics",  icon: Activity },
      ],
    },
    {
      label: "Access",
      items: [
        { label: "Consents",  to: "/app/patient/consents", icon: ShieldCheck },
        { label: "Bills",     to: "/app/patient/bills",    icon: Receipt },
        { label: "History",   to: "/app/patient/history",  icon: History },
      ],
    },
  ],
  laboratory_staff: [
    {
      label: "Laboratory",
      items: [
        { label: "Dashboard", to: "/app/laboratory/dashboard", icon: LayoutDashboard },
        { label: "Test Orders", to: "/app/laboratory/orders", icon: ClipboardList },
        { label: "Results", to: "/app/laboratory/results", icon: FlaskConical },
        { label: "History", to: "/app/laboratory/history", icon: History },
      ],
    },
  ],
  pharmacist: [
    {
      label: "Pharmacy",
      items: [
        { label: "Dashboard", to: "/app/pharmacy/dashboard", icon: LayoutDashboard },
        { label: "Prescriptions", to: "/app/pharmacy/prescriptions", icon: FileText },
        { label: "Dispensing",    to: "/app/pharmacy/dispensing",    icon: Pill },
        { label: "Inventory",     to: "/app/pharmacy/inventory",     icon: ClipboardList },
        { label: "Bills",         to: "/app/pharmacy/bills",         icon: Receipt },
        { label: "History",       to: "/app/pharmacy/history",       icon: History },
      ],
    },
  ],
  caregiver: [
    {
      label: "Care",
      items: [
        { label: "Dashboard", to: "/app/caregiver/dashboard", icon: LayoutDashboard },
        { label: "Patient", to: "/app/caregiver/patient", icon: Users },
        { label: "Medication Schedule", to: "/app/caregiver/schedule", icon: Pill },
        { label: "Status Updates", to: "/app/caregiver/updates", icon: ClipboardList },
        { label: "Photo Upload", to: "/app/caregiver/photo-upload", icon: HeartHandshake },
        { label: "Reminders", to: "/app/caregiver/reminders", icon: BellRing },
      ],
    },
    {
      label: "Access",
      items: [
        { label: "Permissions", to: "/app/caregiver/permissions", icon: ShieldCheck },
        { label: "Expiry", to: "/app/caregiver/expiry", icon: CalendarClock },
      ],
    },
  ],
};

export const ROLE_TITLES: Record<Role, string> = {
  super_admin: "Super Admin Console",
  hospital_admin: "Hospital Administration",
  doctor: "Doctor Workspace",
  nurse: "Nurse Station",
  patient: "Patient Portal",
  laboratory_staff: "Laboratory",
  pharmacist: "Pharmacy",
  caregiver: "Caregiver Portal",
};
