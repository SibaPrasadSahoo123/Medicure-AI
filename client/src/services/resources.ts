import { get, post, patch, put } from "./api";
import type {
  Appointment,
  AuditLog,
  CaregiverRecord,
  CareNote,
  Consent,
  Department,
  DispensingRecord,
  Doctor,
  DoctorProfile,
  DoctorSchedule,
  HospitalScheduleEntry,
  Hospital,
  Invoice,
  InvoiceItem,
  LabOrder,
  LabResult,
  ListResponse,
  Medicine,
  MedicineStats,
  MedicationSchedule,
  NotificationItem,
  PatientProfile,
  PatientView,
  PhotoReview,
  Prescription,
  PrescriptionItem,
  PrescriptionStats,
  InvoiceStats,
  AiMismatch,
  Reminder,
  StaffMember,
  UserSettings,
  User,
} from "@/types";

export const settingsService = {
  get: () => get<{ success: boolean; settings: UserSettings }>("/settings"),
  put: (body: Partial<UserSettings>) => put<{ success: boolean; settings: UserSettings }>("/settings", body),
  patch: (body: Partial<UserSettings>) => patch<{ success: boolean; settings: UserSettings }>("/settings", body),
};

export const hospitalsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Hospital>>("/hospitals", params),
  get: (id: string) => get<{ success: boolean; hospital: Hospital }>(`/hospitals/${id}`),
  create: (body: Partial<Hospital>) => post<{ success: boolean; hospital: Hospital }>("/hospitals", body),
  approve: (id: string) => patch<{ success: boolean; hospital: Hospital }>(`/hospitals/${id}/approve`),
  reject: (id: string) => patch<{ success: boolean; hospital: Hospital }>(`/hospitals/${id}/reject`),
};

export const usersService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<User>>("/users", params),
  deactivate: (id: string) => patch<{ success: boolean; user: User }>(`/users/${id}/deactivate`),
};

export const auditService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<AuditLog>>("/audit-logs", params),
};

export const doctorsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Doctor>>("/doctors", params),
  getSchedules: (doctorId: string) =>
    get<{ success: boolean; items: DoctorSchedule[] }>(`/doctors/${doctorId}/schedules`),
};

export const patientsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<PatientProfile>>("/patients", params),
  me: () => get<{ success: boolean; patient: PatientProfile }>("/patients/me"),
  updateMe: (body: Record<string, unknown>) =>
    post<{ success: boolean; patient: PatientProfile }>("/patients/me", body),
  records: (id: string) => get<ListResponse<{ _id: string; type: string; title?: string }>>(`/patients/${id}/records`),
};

export const appointmentsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Appointment>>("/appointments", params),
  create: (body: Record<string, unknown>) => post<{ success: boolean; appointment: Appointment }>("/appointments", body),
  updateStatus: (id: string, status: string) =>
    patch<{ success: boolean; appointment: Appointment }>(`/appointments/${id}/status`, { status }),
  cancel: (id: string) => patch<{ success: boolean; appointment: Appointment }>(`/appointments/${id}/cancel`),
};

export const prescriptionsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Prescription>>("/prescriptions", params),
  get: (id: string) => get<{ success: boolean; prescription: Prescription; items: PrescriptionItem[] }>(`/prescriptions/${id}`),
  approve: (id: string) => patch<{ success: boolean; prescription: Prescription }>(`/prescriptions/${id}/approve`),
  create: (body: {
    patientId: string;
    hospitalId: string;
    items: { medicineName: string; dosage?: string; frequency?: string; duration?: string; quantity?: number; instructions?: string }[];
    consultationId?: string;
  }) => post<{ success: boolean; prescription: Prescription }>("/prescriptions", body),
};

export const labService = {
  listOrders: (params?: Record<string, unknown>) => get<ListResponse<LabOrder>>("/lab/orders", params),
  listResults: (params?: Record<string, unknown>) => get<ListResponse<LabResult>>("/lab/results", params),
  createOrder: (body: { patientId: string; hospitalId: string; testName: string; testCode?: string; priority?: "routine" | "urgent"; consultationId?: string }) =>
    post<{ success: boolean; order: LabOrder }>("/lab/orders", body),
  updateOrderStatus: (id: string, status: string) =>
    patch<{ success: boolean; order: LabOrder }>(`/lab/orders/${id}/status`, { status }),
  reviewResult: (id: string) => patch<{ success: boolean; result: LabResult }>(`/lab/results/${id}/review`),
};

export const consentsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Consent>>("/consents", params),
  grant: (body: Record<string, unknown>) => post<{ success: boolean; consent: Consent }>("/consents", body),
  revoke: (id: string) => patch<{ success: boolean; consent: Consent }>(`/consents/${id}/revoke`),
};

export const invoicesService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Invoice>>("/invoices", params),
  get:  (id: string) =>
    get<{ success: boolean; invoice: Invoice; items: InvoiceItem[] }>(`/invoices/${id}`),
};

export const staffService = {
  // ── Staff CRUD ──────────────────────────────────────────────────────
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<StaffMember>>("/staff", params),
  get: (id: string) =>
    get<{ success: boolean; user: StaffMember; doctorProfile: DoctorProfile | null }>(`/staff/${id}`),
  add: (body: Partial<StaffMember> & { password?: string }) =>
    post<{ success: boolean; user: StaffMember; doctorProfile: DoctorProfile | null }>("/staff", body),
  update: (id: string, body: Partial<StaffMember>) =>
    patch<{ success: boolean; user: StaffMember; doctorProfile: DoctorProfile | null }>(`/staff/${id}`, body),
  setStatus: (id: string, status: "active" | "inactive") =>
    patch<{ success: boolean; user: StaffMember }>(`/staff/${id}/status`, { status }),
  resetPassword: (id: string, newPassword: string) =>
    patch<{ success: boolean; message: string }>(`/staff/${id}/reset-password`, { newPassword }),

  // ── Departments ─────────────────────────────────────────────────────
  listDepartments: () =>
    get<{ success: boolean; items: Department[] }>("/staff/departments"),
  getDepartment: (id: string) =>
    get<{ success: boolean; department: Department; staffCount: number }>(`/staff/departments/${id}`),
  createDepartment: (body: { name: string; description?: string; headDoctorId?: string }) =>
    post<{ success: boolean; department: Department }>("/staff/departments", body),
  updateDepartment: (id: string, body: Partial<Department> & { headDoctorId?: string }) =>
    patch<{ success: boolean; department: Department }>(`/staff/departments/${id}`, body),
  deleteDepartment: (id: string) =>
    import("./api").then(m => m.api.delete<{ success: boolean }>(`/staff/departments/${id}`).then(r => r.data)),
  getDepartmentStaff: (id: string) =>
    get<{ success: boolean; items: DoctorProfile[] }>(`/staff/departments/${id}/staff`),

  // ── Schedules ───────────────────────────────────────────────────────
  listSchedules: (params?: Record<string, unknown>) =>
    get<{ success: boolean; items: HospitalScheduleEntry[]; total: number }>("/staff/schedules", params),
  getDoctorSchedules: (doctorId: string) =>
    get<{ success: boolean; doctor: DoctorProfile; schedules: DoctorSchedule[] }>(`/staff/schedules/doctor/${doctorId}`),
  addSchedule: (doctorId: string, body: Omit<DoctorSchedule, "_id" | "doctorId">) =>
    post<{ success: boolean; schedule: DoctorSchedule }>(`/staff/schedules/doctor/${doctorId}`, body),
  setSchedules: (doctorId: string, schedules: Omit<DoctorSchedule, "_id" | "doctorId">[]) =>
    import("./api").then(m => m.api.put<{ success: boolean; schedules: DoctorSchedule[] }>(`/staff/schedules/doctor/${doctorId}`, { schedules }).then(r => r.data)),
  updateSchedule: (scheduleId: string, body: Partial<DoctorSchedule>) =>
    patch<{ success: boolean; schedule: DoctorSchedule }>(`/staff/schedules/${scheduleId}`, body),
  deleteSchedule: (scheduleId: string) =>
    import("./api").then(m => m.api.delete<{ success: boolean }>(`/staff/schedules/${scheduleId}`).then(r => r.data)),
};

export const notificationsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<NotificationItem>>("/notifications", params),
  unreadCount: () => get<{ success: boolean; count: number }>("/notifications/unread-count"),
  markRead: (id: string) => patch<{ success: boolean; notification: NotificationItem }>(`/notifications/${id}/read`),
  markAllRead: () => patch<{ success: boolean }>("/notifications/read-all"),
};

export const pharmacyService = {
  // Prescriptions
  listPrescriptions: (params?: Record<string, unknown>) =>
    get<ListResponse<Prescription>>("/pharmacy/prescriptions", params),
  getPrescription: (id: string) =>
    get<{ success: boolean; prescription: Prescription; items: PrescriptionItem[] }>(`/pharmacy/prescriptions/${id}`),
  prescriptionStats: () =>
    get<{ success: boolean; stats: PrescriptionStats }>("/pharmacy/prescriptions/stats"),

  // Dispensing
  dispense: (body: {
    prescriptionId: string;
    items: { prescriptionItemId: string; medicineName: string; medicineId?: string; quantityDispensed: number }[];
    notes?: string;
  }) => post<{ success: boolean; prescription: Prescription; invoice: Invoice; record: DispensingRecord }>("/pharmacy/dispense", body),

  listDispensingRecords: (params?: Record<string, unknown>) =>
    get<ListResponse<DispensingRecord>>("/pharmacy/dispensing", params),
  getDispensingRecord: (id: string) =>
    get<{ success: boolean; record: DispensingRecord }>(`/pharmacy/dispensing/${id}`),
  cancelDispensing: (id: string, cancelReason: string) =>
    patch<{ success: boolean; record: DispensingRecord }>(`/pharmacy/dispensing/${id}/cancel`, { cancelReason }),

  // Inventory
  listMedicines: (params?: Record<string, unknown>) =>
    get<ListResponse<Medicine>>("/pharmacy/inventory", params),
  getMedicine: (id: string) =>
    get<{ success: boolean; medicine: Medicine }>(`/pharmacy/inventory/${id}`),
  createMedicine: (body: Partial<Medicine>) =>
    post<{ success: boolean; medicine: Medicine }>("/pharmacy/inventory", body),
  updateMedicine: (id: string, body: Partial<Medicine>) =>
    patch<{ success: boolean; medicine: Medicine }>(`/pharmacy/inventory/${id}`, body),
  deleteMedicine: (id: string) =>
    patch<{ success: boolean; message: string }>(`/pharmacy/inventory/${id}`, { isActive: false }),
  adjustStock: (id: string, adjustment: number, reason?: string) =>
    patch<{ success: boolean; medicine: Medicine }>(`/pharmacy/inventory/${id}/stock`, { adjustment, reason }),
  getInventoryStats: () =>
    get<{ success: boolean; stats: MedicineStats }>("/pharmacy/inventory/stats"),

  // Invoices
  listInvoices: (params?: Record<string, unknown>) =>
    get<ListResponse<Invoice>>("/pharmacy/invoices", params),
  getInvoice: (id: string) =>
    get<{ success: boolean; invoice: Invoice; items: InvoiceItem[] }>(`/pharmacy/invoices/${id}`),
  markInvoicePaid: (id: string, body?: { paidAt?: string; notes?: string }) =>
    patch<{ success: boolean; invoice: Invoice }>(`/pharmacy/invoices/${id}/pay`, body ?? {}),
  invoiceStats: () =>
    get<{ success: boolean; stats: InvoiceStats }>("/pharmacy/invoices/stats"),

  // Patient-facing (7.5)
  myDispensingHistory: (params?: Record<string, unknown>) =>
    get<ListResponse<DispensingRecord>>("/pharmacy/my/dispensing", params),
};

export const caregiversService = {
  // Core
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<CaregiverRecord>>("/caregivers", params),
  get: (id: string) =>
    get<{ success: boolean; caregiver: CaregiverRecord }>(`/caregivers/${id}`),
  create: (body: Record<string, unknown>) =>
    post<{ success: boolean; caregiver: CaregiverRecord; consent: Consent }>("/caregivers", body),
  invite: (body: Record<string, unknown>) =>
    post<{ success: boolean; caregiver: CaregiverRecord; consent: Consent }>("/caregivers/invite", body),
  revoke: (id: string) => patch<{ success: boolean }>(`/caregivers/${id}/revoke`),
  extend: (id: string, newExpiresAt: string) =>
    patch<{ success: boolean; consent: Consent }>(`/caregivers/${id}/extend`, { newExpiresAt }),

  // 8.2 — consent-gated patient view
  getPatientView: () =>
    get<{ success: boolean; patientView: PatientView }>("/caregivers/portal/patient-view"),

  // 8.3 — medication schedule
  listSchedules: (params?: Record<string, unknown>) =>
    get<ListResponse<MedicationSchedule>>("/caregivers/portal/schedule", params),
  createSchedule: (body: Record<string, unknown>) =>
    post<{ success: boolean; schedule: MedicationSchedule }>("/caregivers/portal/schedule", body),
  updateSlot: (id: string, body: { slotIndex: number; status: string; note?: string }) =>
    patch<{ success: boolean; schedule: MedicationSchedule }>(`/caregivers/portal/schedule/${id}/slot`, body),

  // 8.3 — care notes
  listCareNotes: (params?: Record<string, unknown>) =>
    get<ListResponse<CareNote>>("/caregivers/portal/care-notes", params),
  createCareNote: (body: Record<string, unknown>) =>
    post<{ success: boolean; careNote: CareNote }>("/caregivers/portal/care-notes", body),

  // 8.4 — photo upload (FormData — handled with raw axios)
  uploadPhoto: (formData: FormData) =>
    import("./api").then(({ api }) =>
      api.post<{
        success: boolean;
        record: PhotoReview;
        mismatches: AiMismatch[];
        hasMismatches: boolean;
        disclaimer: string;
      }>(
        "/caregivers/portal/photo-upload",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      ).then(r => r.data)
    ),

  // 8.4 — photo list (caregiver's own uploads with mismatch data)
  listPhotos: (params?: Record<string, unknown>) =>
    get<ListResponse<PhotoReview>>("/caregivers/portal/photos", params),

  // 8.4 — mismatches (doctor review list — keep for backward compat)
  listMismatches: (params?: Record<string, unknown>) =>
    get<ListResponse<PhotoReview>>("/caregivers/portal/mismatches", params),

  // 8.5 — reminders
  listReminders: (params?: Record<string, unknown>) =>
    get<ListResponse<Reminder>>("/caregivers/portal/reminders", params),
  createReminder: (body: Record<string, unknown>) =>
    post<{ success: boolean; reminder: Reminder }>("/caregivers/portal/reminders", body),
  updateReminder: (id: string, body: Record<string, unknown>) =>
    patch<{ success: boolean; reminder: Reminder }>(`/caregivers/portal/reminders/${id}`, body),

  // 8.5 — permissions (with server-side auto-expire)
  listPermissions: (params?: Record<string, unknown>) =>
    get<ListResponse<Consent>>("/caregivers/portal/permissions", params),
};

export const vitalsService = {
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<import("@/types").Vitals>>("/vitals", params),
  latest: (params?: Record<string, unknown>) =>
    get<{ success: boolean; record: import("@/types").Vitals | null }>("/vitals/latest", params),
  create: (body: Partial<import("@/types").Vitals>) =>
    post<{ success: boolean; record: import("@/types").Vitals }>("/vitals", body),
};

export const timelineService = {
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<import("@/types").TimelineEvent>>("/timeline", params),
};

export const consultationsService = {
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<import("@/types").Consultation>>("/consultations", params),
  get: (id: string) =>
    get<{ success: boolean; consultation: import("@/types").Consultation }>(`/consultations/${id}`),
  create: (body: Record<string, unknown>) =>
    post<{ success: boolean; consultation: import("@/types").Consultation }>("/consultations", body),
  update: (id: string, body: Record<string, unknown>) =>
    import("./api").then(({ api }) =>
      api.put<{ success: boolean; consultation: import("@/types").Consultation }>(`/consultations/${id}`, body).then(r => r.data)
    ),
};

export const commissionService = {
  // Settings (super_admin only)
  listSettings: () =>
    get<{ success: boolean; items: import("@/types").CommissionSettings[]; total: number }>("/commissions/settings"),
  getSetting: (id: string) =>
    get<{ success: boolean; rule: import("@/types").CommissionSettings }>(`/commissions/settings/${id}`),
  createSetting: (body: Partial<import("@/types").CommissionSettings>) =>
    post<{ success: boolean; rule: import("@/types").CommissionSettings }>("/commissions/settings", body),
  updateSetting: (id: string, body: Partial<import("@/types").CommissionSettings>) =>
    import("./api").then(({ api }) =>
      api.put<{ success: boolean; rule: import("@/types").CommissionSettings }>(`/commissions/settings/${id}`, body).then(r => r.data)
    ),

  // Allocations
  listAllocations: (params?: Record<string, unknown>) =>
    get<ListResponse<import("@/types").CommissionAllocation>>("/commissions/allocations", params),

  // Summary
  getSummary: (params?: Record<string, unknown>) =>
    get<{ success: boolean; summary: import("@/types").CommissionSummary }>("/commissions/summary", params),
};
