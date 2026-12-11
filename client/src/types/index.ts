import type { LucideIcon } from "lucide-react";

export type Role =
  | "super_admin"
  | "hospital_admin"
  | "doctor"
  | "nurse"
  | "patient"
  | "lab_staff"
  | "pharmacist"
  | "caregiver";

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string;
  hospitalId?: string;
  hospitalName?: string;
  phone?: string;
  department?: string;
  status?: string;
  lastLoginAt?: string;
}

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

export interface ListResponse<T> {
  success: boolean;
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "in_consultation"
  | "completed"
  | "cancelled"
  | "no_show";

export type PrescriptionStatus = "created" | "approved" | "dispensed" | "partial";
export type LabStatus = "ordered" | "received" | "in_progress" | "completed" | "verified";
export type ConsentStatus = "active" | "revoked" | "expired";

export interface Hospital {
  _id: string;
  name: string;
  registrationNumber: string;
  status: "pending" | "approved" | "rejected" | "suspended";
  address?: { city?: string; state?: string };
  contact?: { phone?: string; email?: string };
  hospitalAdminId?: string;
  createdAt?: string;
}

export interface DoctorSchedule {
  _id: string;
  doctorId: string;
  dayOfWeek: number; // 0=Sun … 6=Sat
  startTime: string; // HH:mm
  endTime: string;
  slotDurationMin: number;
  isAvailable: boolean;
}

export interface Doctor {
  _id: string;
  userId: { _id: string; name: string; email: string; phone?: string } | string;
  hospitalId: string;
  departmentId?: string;
  specialization?: string;
  qualifications?: string;
  consultationFee?: number;
  status?: string;
}

export interface Appointment {
  _id: string;
  patientId: { _id: string; name: string; email?: string } | string;
  doctorId: { _id: string; name: string } | string;
  hospitalId: string;
  departmentId?: string;
  slot: { date: string; startTime: string; endTime: string };
  reason?: string;
  concernText?: string;
  status: AppointmentStatus;
  createdAt?: string;
}

export interface PrescriptionItem {
  _id: string;
  prescriptionId: string;
  medicineName: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  quantity?: number;
  instructions?: string;
  isDispensed?: boolean;
}

export interface Prescription {
  _id: string;
  patientId: string;
  doctorId: string;
  hospitalId: string;
  status: PrescriptionStatus;
  approvedBy?: string;
  createdAt?: string;
}

export interface LabOrder {
  _id: string;
  patientId: string | { _id: string; name: string; email: string };
  doctorId: string | { _id: string; name: string };
  hospitalId: string;
  testName: string;
  testCode?: string;
  status: LabStatus;
  priority?: "routine" | "urgent";
  createdAt?: string;
}

export interface LabResult {
  _id: string;
  labOrderId: string | { _id: string; testName: string; testCode?: string; priority?: string };
  patientId: string | { _id: string; name: string; email: string };
  resultData?: Record<string, unknown>;
  resultFileUrl?: string;
  status: "pending" | "verified" | "sent_to_doctor" | "reviewed";
  verifiedBy?: string | { _id: string; name: string };
  verifiedAt?: string;
  createdAt?: string;
}

export interface Consent {
  _id: string;
  patientId: string;
  grantedToType: "hospital" | "doctor" | "caregiver" | "lab" | "pharmacy";
  grantedToId?: string;
  hospitalId?: string;
  role?: string;
  purpose: string;
  scope: string[];
  status: ConsentStatus;
  expiresAt: string;
  createdAt?: string;
}

export interface NotificationItem {
  _id: string;
  userId: string;
  type: string;
  title: string;
  message?: string;
  isRead: boolean;
  link?: string;
  createdAt?: string;
}

export interface Invoice {
  _id: string;
  patientId: string;
  hospitalId: string;
  type: string;
  status: "unpaid" | "paid" | "cancelled";
  totalAmount: number;
  createdAt?: string;
}

export interface AuditLog {
  _id: string;
  actorId: string;
  actorRole?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  timestamp: string;
}

export interface PatientProfile {
  _id: string;
  userId: string | { _id: string; name: string; email: string; phone?: string };
  gender?: string;
  bloodGroup?: string;
  dateOfBirth?: string;
}
