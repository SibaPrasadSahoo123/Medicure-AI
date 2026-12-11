import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectId = z.string().regex(objectIdRegex, "Invalid id");

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name is too short").max(80),
    email: z.string().email("Invalid email"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().min(7).max(20).optional(),
    role: z.enum(["patient", "caregiver", "hospital_admin", "super_admin"]),
    hospitalId: objectId.optional(),
  })
  .refine((d) => d.role !== "hospital_admin" || !!d.hospitalId, {
    message: "hospitalId is required for hospital_admin",
    path: ["hospitalId"],
  });

export const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "refreshToken is required"),
});

export const createHospitalSchema = z.object({
  name: z.string().min(2).max(120),
  registrationNumber: z.string().min(2).max(80),
  address: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      pincode: z.string().optional(),
    })
    .optional(),
  contact: z
    .object({ phone: z.string().optional(), email: z.string().email().optional() })
    .optional(),
  status: z.enum(["pending", "approved"]).optional(),
});

export const updateHospitalSchema = createHospitalSchema.partial();

export const doctorSchema = z.object({
  userId: objectId,
  hospitalId: objectId,
  departmentId: objectId.optional(),
  specialization: z.string().optional(),
  qualifications: z.string().optional(),
  experienceYears: z.number().min(0).optional(),
  consultationFee: z.number().min(0).optional(),
  bio: z.string().optional(),
  consultMode: z.enum(["in-person", "video", "both"]).optional(),
});

export const scheduleSchema = z.object({
  dayOfWeek: z.number().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm"),
  slotDurationMin: z.number().min(5).optional(),
  isAvailable: z.boolean().optional(),
});

export const patientProfileSchema = z.object({
  dateOfBirth: z.string().optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  bloodGroup: z.string().optional(),
  address: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      pincode: z.string().optional(),
    })
    .optional(),
  emergencyContact: z
    .object({ name: z.string().optional(), phone: z.string().optional(), relation: z.string().optional() })
    .optional(),
  heightCm: z.number().min(0).optional(),
  weightKg: z.number().min(0).optional(),
  allergies: z.array(z.string()).optional(),
  chronicConditions: z.array(z.string()).optional(),
});

export const appointmentSchema = z.object({
  doctorId: objectId,
  hospitalId: objectId,
  departmentId: objectId.optional(),
  slot: z.object({
    date: z.string(),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
  }),
  reason: z.string().max(500).optional(),
  concernText: z.string().max(2000).optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(["pending", "confirmed", "in_consultation", "completed", "cancelled", "no_show"]),
});

export const consultationSchema = z.object({
  appointmentId: objectId,
  patientId: objectId,
  hospitalId: objectId,
  notes: z.string().optional(),
  diagnosis: z.string().optional(),
  followUpPlan: z.string().optional(),
  status: z.enum(["draft", "completed"]).optional(),
});

export const prescriptionSchema = z.object({
  patientId: objectId,
  hospitalId: objectId,
  consultationId: objectId.optional(),
  items: z
    .array(
      z.object({
        medicineName: z.string().min(1),
        dosage: z.string().optional(),
        frequency: z.string().optional(),
        duration: z.string().optional(),
        quantity: z.number().min(0).optional(),
        instructions: z.string().optional(),
      })
    )
    .min(1, "At least one medicine is required"),
});

export const labOrderSchema = z.object({
  patientId: objectId,
  hospitalId: objectId,
  testName: z.string().min(1),
  testCode: z.string().optional(),
  priority: z.enum(["routine", "urgent"]).optional(),
  consultationId: objectId.optional(),
});

export const labResultSchema = z.object({
  labOrderId: objectId,
  // resultData may arrive as a JSON string from multipart form submissions
  resultData: z
    .union([z.record(z.any()), z.string()])
    .optional()
    .transform((v) => {
      if (typeof v === "string") {
        try { return JSON.parse(v); } catch { return undefined; }
      }
      return v;
    }),
  status: z.enum(["pending", "verified", "sent_to_doctor", "reviewed"]).optional(),
});

export const updateLabOrderStatusSchema = z.object({
  status: z.enum(["ordered", "received", "in_progress", "completed", "verified"]),
});

export const dispenseSchema = z.object({
  prescriptionId: objectId,
  items: z.array(z.object({ medicineName: z.string(), quantity: z.number().min(1) })).min(1),
});

export const caregiverSchema = z.object({
  patientId: objectId,
  relation: z.string().optional(),
  authorisedFields: z.array(z.enum(["medications", "schedules", "status_notes", "photos", "vitals"])).default([]),
  purpose: z.string().min(2),
  expiresAt: z.string(),
});

export const consentSchema = z.object({
  patientId: objectId.optional(), // defaults to req.user for patients
  grantedToType: z.enum(["hospital", "doctor", "caregiver", "lab", "pharmacy"]),
  grantedToId: objectId.optional(),
  hospitalId: objectId.optional(),
  role: z.string().optional(),
  purpose: z.string().min(2),
  scope: z.array(z.enum(["appointments", "records", "prescriptions", "lab_results", "photos"])).min(1),
  expiresAt: z.string(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export { objectId };
