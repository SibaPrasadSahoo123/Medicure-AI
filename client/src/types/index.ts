import type { LucideIcon } from "lucide-react";

export type Role =
  | "super_admin"
  | "hospital_admin"
  | "doctor"
  | "nurse"
  | "patient"
  | "laboratory_staff"
  | "pharmacist"
  | "caregiver";

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: Role;
  avatar?: string;           // Cloudinary secure_url (or any HTTPS URL)
  avatarPublicId?: string;   // Cloudinary public_id — used for server-side deletion
  hospitalId?: string;
  hospitalName?: string;
  phone?: string;
  department?: string;
  status?: string;
  lastLoginAt?: string;
}

export interface UserSettings {
  _id?: string;
  notifications?: { email?: boolean; push?: boolean; accessAlerts?: boolean };
  appearance?:    { theme?: "light" | "dark" | "system" };
  preferences?:   { aiLanguage?: "en" | "hi" | "or" | "te"; dateFormat?: "dmy" | "mdy" | "ymd" };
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
  hospitalId: { _id: string; name: string; address?: { city?: string; state?: string } } | string;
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

export interface PrescriptionStats {
  total: number;
  created: number;
  approved: number;
  partial: number;
  dispensed: number;
  awaitingDispensing: number;
}

export interface InvoiceStats {
  total: number;
  totalRevenue: number;
  pending: number;
  pendingAmount: number;
  paid: number;
  paidAmount: number;
  refunded: number;
  refundedAmount: number;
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
  patientId: string;
  doctorId: string;
  hospitalId: string;
  testName: string;
  testCode?: string;
  status: LabStatus;
  priority?: string;
  createdAt?: string;
}

export interface LabResult {
  _id: string;
  labOrderId: string;
  patientId: string;
  resultData?: Record<string, unknown>;
  status: string;
  verifiedAt?: string;
  createdAt?: string;
}

export interface Consent {
  _id: string;
  patientId: string;
  grantedToType: "hospital" | "doctor" | "caregiver" | "lab" | "pharmacy";
  grantedToId?: { _id: string; name: string; email?: string } | string;
  hospitalId?: { _id: string; name: string } | string;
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

// ── Caregiver feature types (8.1–8.5) ────────────────────────────────────────

export type CaregiverStatus = "active" | "revoked" | "expired";
export type AuthorisedField = "medications" | "schedules" | "status_notes" | "photos" | "vitals";

export interface CaregiverRecord {
  _id: string;
  userId: string | { _id: string; name: string; email: string };
  patientId: string;
  relation?: string;
  authorisedFields: AuthorisedField[];
  consentId: string;
  status: CaregiverStatus;
  inviteEmail?: string;
  createdAt?: string;
}

export interface PatientView {
  _id: string;
  name: string;
  email?: string;
  relation?: string;
  authorisedFields: AuthorisedField[];
  consent: {
    _id: string;
    scope: string[];
    status: ConsentStatus;
    expiresAt: string;
    purpose: string;
  };
  profile?: {
    gender?: string;
    bloodGroup?: string;
    heightCm?: number;
    weightKg?: number;
    allergies?: string[];
    chronicConditions?: string[];
  };
  recentPrescriptions?: {
    _id: string;
    status: string;
    createdAt?: string;
    items: {
      medicineName: string;
      dosage?: string;
      frequency?: string;
      duration?: string;
      instructions?: string;
    }[];
  }[];
}

export interface ScheduleSlot {
  time: string;
  status: "pending" | "given" | "missed" | "skipped" | "unable_to_confirm";
  takenAt?: string;
  note?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface MedicationSchedule {
  _id: string;
  patientId: string;
  caregiverId?: string;
  medicineName: string;
  dosage?: string;
  frequency?: string;
  instructions?: string;
  startDate: string;
  endDate?: string;
  todaySlots: ScheduleSlot[];
  isActive: boolean;
  createdAt?: string;
}

export interface CareNote {
  _id: string;
  patientId: string;
  caregiverId: string;
  consentId: string;
  note: string;
  category: "general" | "medication" | "vitals" | "behaviour" | "nutrition" | "other";
  vitals?: {
    temperature?: string;
    bloodPressure?: string;
    pulse?: string;
    oxygenSaturation?: string;
  };
  isVisibleToDoctor: boolean;
  createdAt?: string;
}

export interface AiMismatch {
  field: string;
  detected?: string;
  expected?: string;
  message: string;
  severity: "info" | "warning" | "critical";
}

export interface PhotoReview {
  _id: string;
  patientId: string;
  caregiverId: string;
  consentId: string;
  fileUrl: string;
  mimeType?: string;
  fileSize?: number;
  title?: string;
  extractedText?: string;
  detectedMedicine?: string;
  detectedStrength?: string;
  prescriptionItemId?: string;
  expectedMedicine?: string;
  expectedStrength?: string;
  hasMismatch: boolean;
  mismatches: AiMismatch[];
  aiDisclaimer?: string;
  reviewStatus: "pending" | "resolved" | "escalated";
  reviewedBy?: string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt?: string;
}

export type PhotoRecord = PhotoReview;

// ── Hospital Staff types ──────────────────────────────────────────────────────

export type StaffRole = "doctor" | "nurse" | "laboratory_staff" | "pharmacist";

export interface DoctorProfile {
  _id: string;
  userId: string;
  hospitalId: string;
  departmentId?: { _id: string; name: string } | string;
  specialization?: string;
  qualifications?: string;
  experienceYears?: number;
  consultationFee?: number;
  consultMode?: "in-person" | "video" | "both";
  bio?: string;
  status?: "active" | "inactive";
}

export interface Department {
  _id: string;
  name: string;
  hospitalId: string;
  description?: string;
  headDoctorId?: { _id: string; name: string; email?: string } | string | null;
  createdAt?: string;
  staffCount?: number;
}

export interface HospitalScheduleEntry {
  doctor: {
    _id: string;
    userId: { _id: string; name: string; email?: string } | string;
    departmentId?: { _id: string; name: string } | string;
    specialization?: string;
    consultationFee?: number;
  };
  schedules: DoctorSchedule[];
}

export interface DoctorSchedule {
  _id: string;
  doctorId: string;
  dayOfWeek: number;   // 0=Sun … 6=Sat
  startTime: string;   // HH:mm
  endTime: string;
  slotDurationMin: number;
  isAvailable: boolean;
}

export interface StaffMember {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: StaffRole;
  hospitalId: string;
  status: "active" | "inactive" | "pending";
  createdAt?: string;
  // enriched by API
  doctorProfile?: DoctorProfile | null;
  // form helpers
  password?: string;
  departmentId?: string;
  specialization?: string;
  qualifications?: string;
  experienceYears?: number;
  consultationFee?: number;
  consultMode?: "in-person" | "video" | "both";
  bio?: string;
}

export interface Medicine {
  _id: string;
  hospitalId: string;
  name: string;
  brandName?: string;
  genericName?: string;
  category?: string;
  manufacturer?: string;
  unit?: string;
  stockQty: number;
  lowStockThreshold: number;
  batchNumber?: string;
  expiryDate?: string;
  price: number;
  gstPercent: number;
  requiresPrescription: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MedicineStats {
  totalMedicines: number;
  totalStock: number;
  lowStockCount: number;
  expiredCount: number;
  outOfStockCount: number;
}

export type DispensingStatus =
  | "pending"
  | "processing"
  | "partially_dispensed"
  | "dispensed"
  | "cancelled";

export interface DispensingItem {
  prescriptionItemId: string;
  medicineId?: string;
  medicineName: string;
  quantityRequested: number;
  quantityDispensed: number;
  unitPrice: number;
  isDispensed: boolean;
}

export interface DispensingRecord {
  _id: string;
  prescriptionId: string | Prescription;
  patientId: string | { _id: string; name: string; email?: string };
  hospitalId: string;
  invoiceId?: string | Invoice;
  pharmacistId: string | { _id: string; name: string };
  status: DispensingStatus;
  items: DispensingItem[];
  totalAmount: number;
  notes?: string;
  cancelReason?: string;
  createdAt?: string;
}

export interface InvoiceItem {
  _id: string;
  invoiceId: string;
  description: string;
  medicineId?: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
  gstAmount: number;
  amount: number;
  totalAmount: number;
  refId?: string;
}

// Extend Invoice with new fields
export interface Invoice {
  _id: string;
  invoiceNumber?: string;
  patientId: string | { _id: string; name: string; email?: string };
  hospitalId: string;
  prescriptionId?: string;
  type: string;
  status: "pending" | "unpaid" | "paid" | "failed" | "refunded";
  subtotal?: number;
  gstAmount?: number;
  totalAmount: number;
  paidAt?: string;
  notes?: string;
  generatedBy?: string | { _id: string; name: string };
  createdAt?: string;
}

export type ReminderType = "medication" | "appointment" | "vitals_check" | "other";

export type ReminderStatus = "active" | "done" | "dismissed" | "auto_stopped";

export interface Reminder {
  _id: string;
  caregiverId: string;
  patientId: string;
  consentId: string;
  title: string;
  description?: string;
  type: ReminderType;
  scheduledAt: string;
  repeatPattern: "none" | "daily" | "weekly";
  status: ReminderStatus;
  autoStoppedReason?: string;
  notifyEmail?: boolean;
  createdAt?: string;
}

// ── Payments (Razorpay) ─────────────────────────────────────────────────────
export type PaymentServiceType = "appointment" | "invoice" | "lab" | "pharmacy";
export type PaymentStatus = "created" | "pending" | "authorized" | "captured" | "failed" | "refunded";

export interface Payment {
  _id: string;
  receiptNumber?: string;
  patientId: string | { _id: string; name: string; email?: string };
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  amount: number;          // paisa
  amountInr?: number;      // rupees (server-computed convenience)
  currency: string;
  status: PaymentStatus;
  paymentMethod?: string;
  failureReason?: string;
  serviceType: PaymentServiceType;
  serviceRefId?: string;
  serviceName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaymentOrderResult {
  success: boolean;
  free?: boolean;
  alreadyPaid?: boolean;
  reused?: boolean;
  orderId?: string;
  amount?: number;
  amountInr?: number;
  currency?: string;
  keyId?: string;
  paymentId?: string;
  payment?: Payment;
}

export interface PaymentVerifyResult {
  success: boolean;
  verified: boolean;
  alreadyVerified?: boolean;
  payment: Payment;
  service?: { kind: string; appointment?: unknown; invoice?: unknown };
}

export interface PaymentsConfig {
  success: boolean;
  configured: boolean;
  keyId: string;
  currency: string;
}

// ── Vitals ────────────────────────────────────────────────────────────────────

export interface Vitals {
  _id: string;
  patientId: string;
  recordedBy: string;
  hospitalId?: string;
  recordedAt: string;
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  heartRate?: number;
  temperature?: number;
  oxygenSaturation?: number;
  bloodGlucose?: number;
  weightKg?: number;
  heightCm?: number;
  bmi?: number;
  source?: "nurse" | "patient_self" | "device" | "caregiver";
  notes?: string;
  createdAt?: string;
}

// ── Timeline ──────────────────────────────────────────────────────────────────

export type TimelineEventType =
  | "appointment" | "consultation" | "prescription"
  | "lab_order" | "lab_result" | "medical_record"
  | "payment" | "invoice" | "vitals";

export interface TimelineEvent {
  type: TimelineEventType;
  date: string;
  id: string;
  title: string;
  status?: string;
  // type-specific optional fields
  doctor?: string;
  hospital?: string;
  slotTime?: string;
  diagnosis?: string;
  notes?: string;
  items?: PrescriptionItem[];
  testName?: string;
  testCode?: string;
  priority?: string;
  resultFileUrl?: string;
  subType?: string;
  fileUrl?: string;
  amountInr?: number;
  serviceType?: string;
  receiptNumber?: string;
  totalAmount?: number;
  invoiceType?: string;
  source?: string;
  // raw backend document (use sparingly)
  raw?: Record<string, unknown>;
}

// ── Consultation (extended) ───────────────────────────────────────────────────

export interface Consultation {
  _id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string | { _id: string; name: string };
  hospitalId: string;
  notes?: string;
  diagnosis?: string;
  followUpPlan?: string;
  status: "draft" | "completed";
  startedAt?: string;
  endedAt?: string;
  createdAt?: string;
}

// ── Commission ────────────────────────────────────────────────────────────────

export interface CommissionSettings {
  _id: string;
  hospitalId?: string | null;
  platformPct: number;
  hospitalPct: number;
  doctorPct: number;
  routeEnabled: boolean;
  notes?: string;
  effectiveFrom?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type CommissionTransferStatus =
  | "not_applicable" | "pending" | "processing"
  | "processed" | "failed" | "reversed";

export interface CommissionAllocation {
  _id: string;
  paymentId: string | { _id: string; razorpayPaymentId?: string; receiptNumber?: string; status: string; amount: number };
  appointmentId?: string;
  patientId: string | { _id: string; name: string; email?: string };
  hospitalId: string | { _id: string; name: string };
  doctorId: string | { _id: string; name: string };
  grossAmountPaise: number;
  platformPct: number;
  hospitalPct: number;
  doctorPct: number;
  platformAmountInr: number;
  hospitalAmountInr: number;
  doctorAmountInr: number;
  transferStatus: CommissionTransferStatus;
  transferError?: string;
  createdAt?: string;
}

export interface CommissionSummary {
  totalGrossInr: number;
  totalPlatformInr: number;
  totalHospitalInr: number;
  totalDoctorInr: number;
  count: number;
}
