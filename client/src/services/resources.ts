import { get, post, patch, api } from "./api";
import type {
  Appointment,
  AuditLog,
  Consent,
  Doctor,
  DoctorSchedule,
  Hospital,
  Invoice,
  LabOrder,
  LabResult,
  ListResponse,
  NotificationItem,
  PatientProfile,
  Prescription,
  PrescriptionItem,
  User,
} from "@/types";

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
};

export const labService = {
  listOrders: (params?: Record<string, unknown>) => get<ListResponse<LabOrder>>("/lab/orders", params),
  getOrder: (id: string) => get<{ success: boolean; order: LabOrder }>(`/lab/orders/${id}`),
  updateOrderStatus: (id: string, status: string) =>
    patch<{ success: boolean; order: LabOrder }>(`/lab/orders/${id}/status`, { status }),

  listResults: (params?: Record<string, unknown>) => get<ListResponse<LabResult>>("/lab/results", params),
  getResult: (id: string) => get<{ success: boolean; result: LabResult }>(`/lab/results/${id}`),
  uploadResult: (formData: FormData) =>
    api
      .post<{ success: boolean; result: LabResult }>("/lab/results", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),
  sendToDoctor: (id: string) =>
    patch<{ success: boolean; result: LabResult }>(`/lab/results/${id}/send-to-doctor`),
  reviewResult: (id: string) => patch<{ success: boolean; result: LabResult }>(`/lab/results/${id}/review`),
};

export const consentsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Consent>>("/consents", params),
  grant: (body: Record<string, unknown>) => post<{ success: boolean; consent: Consent }>("/consents", body),
  revoke: (id: string) => patch<{ success: boolean; consent: Consent }>(`/consents/${id}/revoke`),
};

export const invoicesService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<Invoice>>("/invoices", params),
};

export const notificationsService = {
  list: (params?: Record<string, unknown>) => get<ListResponse<NotificationItem>>("/notifications", params),
  markAllRead: () => patch<{ success: boolean }>("/notifications/read-all"),
};

export const pharmacyService = {
  listPrescriptions: (params?: Record<string, unknown>) =>
    get<ListResponse<Prescription>>("/pharmacy/prescriptions", params),
  dispense: (body: { prescriptionId: string; items: { medicineName: string; quantity: number }[] }) =>
    post<{ success: boolean; prescription: Prescription; invoice: Invoice }>("/pharmacy/dispense", body),
};

export const caregiversService = {
  list: (params?: Record<string, unknown>) =>
    get<ListResponse<{ _id: string; userId: string; patientId: string; relation?: string; authorisedFields: string[]; status: string }>>("/caregivers", params),
  revoke: (id: string) => patch<{ success: boolean }>(`/caregivers/${id}/revoke`),
};
