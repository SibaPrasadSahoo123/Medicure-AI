export const ROLES = [
  "super_admin",
  "hospital_admin",
  "doctor",
  "nurse",
  "patient",
  "lab_staff",
  "pharmacist",
  "caregiver",
];

export const USER_STATUS = ["active", "inactive", "pending"];

export const HOSPITAL_STATUS = ["pending", "approved", "rejected", "suspended"];

export const APPOINTMENT_STATUS = [
  "pending",
  "confirmed",
  "in_consultation",
  "completed",
  "cancelled",
  "no_show",
];

export const PRESCRIPTION_STATUS = ["created", "approved", "dispensed", "partial"];

export const LAB_STATUS = ["ordered", "received", "in_progress", "completed", "verified"];

export const CONSENT_STATUS = ["active", "revoked", "expired"];

export const CONSENT_GRANTED_TYPES = ["hospital", "doctor", "caregiver", "lab", "pharmacy"];

export const CONSENT_SCOPES = [
  "appointments",
  "records",
  "prescriptions",
  "lab_results",
  "photos",
];

export const CAREGIVER_FIELDS = ["medications", "schedules", "status_notes", "photos", "vitals"];

export const INVOICE_TYPES = ["pharmacy", "lab", "consultation", "other"];
export const INVOICE_STATUS = ["unpaid", "paid", "cancelled"];

export const MEDICAL_RECORD_TYPES = [
  "report",
  "prescription",
  "health_reading",
  "voice_note",
  "ai_summary",
  "photo",
];
