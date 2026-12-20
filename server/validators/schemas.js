import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectId = z.string().regex(objectIdRegex, "Invalid id");

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name is too short").max(80),
    email: z.string().email("Invalid email"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().min(7).max(20).optional(),
    // All self-registrable roles. Staff roles (doctor/nurse/etc.) are only
    // provisioned by a hospital admin — the backend enforces this via RBAC.
    role: z.enum([
      "patient",
      "caregiver",
      "hospital_admin",
      "super_admin",
      "doctor",
      "nurse",
      "laboratory_staff",
      "lab_staff", // legacy alias — canonicalised by the controller
      "pharmacist",
    ]),
    hospitalId: objectId.optional(),
    // For hospital_admin self-registration — create a new hospital in one step.
    hospitalName: z.string().min(2).max(120).optional(),
    hospitalRegNumber: z.string().min(2).max(80).optional(),
  })
  .refine(
    (d) =>
      d.role !== "hospital_admin" ||
      !!d.hospitalId ||
      (!!d.hospitalName && !!d.hospitalRegNumber),
    {
      message:
        "Hospital admins must supply either an existing hospitalId OR provide a hospital name and registration number to create one.",
      path: ["hospitalName"],
    }
  );

export const firebaseAuthSchema = z.object({
  idToken:           z.string().min(1, "Firebase ID token is required"),
  name:              z.string().min(1).max(80).optional(),
  role:              z.enum([
    "patient", "caregiver", "hospital_admin",
    "doctor", "nurse", "laboratory_staff", "lab_staff", "pharmacist", "super_admin",
  ]).optional(),
  phone:             z.string().min(7).max(20).optional(),
  hospitalName:      z.string().min(2).max(120).optional(),
  hospitalRegNumber: z.string().min(2).max(80).optional(),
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
  resultData: z.record(z.any()).optional(),
  status: z.enum(["pending", "verified", "sent_to_doctor", "reviewed"]).optional(),
});

export const updateLabOrderStatusSchema = z.object({
  status: z.enum(["ordered", "received", "in_progress", "completed", "verified"]),
});

export const dispenseSchema = z.object({
  prescriptionId: objectId,
  items: z.array(z.object({ medicineName: z.string(), quantity: z.number().min(1) })).min(1),
});

// ── Pharmacy Inventory ────────────────────────────────────────────────────────

export const medicineSchema = z.object({
  name:                 z.string().min(1).max(200),
  brandName:            z.string().max(200).optional(),
  genericName:          z.string().max(200).optional(),
  category:             z.string().max(100).optional(),
  manufacturer:         z.string().max(200).optional(),
  unit:                 z.string().max(50).optional(),
  stockQty:             z.number().int().min(0).optional(),
  lowStockThreshold:    z.number().int().min(0).optional(),
  batchNumber:          z.string().max(100).optional(),
  expiryDate:           z.string().optional(),       // ISO date string
  price:                z.number().min(0).optional(),
  gstPercent:           z.number().min(0).max(100).optional(),
  requiresPrescription: z.boolean().optional(),
  isActive:             z.boolean().optional(),
});

export const medicineUpdateSchema = medicineSchema.partial();

export const stockAdjustSchema = z.object({
  adjustment: z.number().int(), // positive = add, negative = deduct
  reason:     z.string().min(1).max(500).optional(),
});

// ── Dispensing ────────────────────────────────────────────────────────────────

export const dispenseV2Schema = z.object({
  prescriptionId: objectId,
  items: z.array(
    z.object({
      prescriptionItemId: objectId,
      medicineName:       z.string().min(1),
      medicineId:         objectId.optional(),
      quantityDispensed:  z.number().int().min(1),
    })
  ).min(1),
  notes: z.string().max(500).optional(),
});

export const cancelDispensingSchema = z.object({
  cancelReason: z.string().min(2).max(500),
});

// ── Invoice payment ───────────────────────────────────────────────────────────

export const markPaidSchema = z.object({
  paidAt: z.string().optional(),
  notes:  z.string().max(500).optional(),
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

// ── Caregiver sub-feature schemas (8.3–8.5) ───────────────────────────────────

export const medicationScheduleSchema = z.object({
  medicineName: z.string().min(1),
  dosage: z.string().optional(),
  frequency: z.string().optional(),
  instructions: z.string().optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
  todaySlots: z
    .array(z.object({ time: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm format") }))
    .optional(),
});

export const scheduleSlotSchema = z.object({
  slotIndex: z.number().int().min(0),
  status: z.enum(["given", "missed", "skipped", "unable_to_confirm"]),
  note: z.string().optional(),
});

export const careNoteSchema = z.object({
  note: z.string().min(1).max(2000),
  category: z
    .enum(["general", "medication", "vitals", "behaviour", "nutrition", "other"])
    .optional(),
  vitals: z
    .object({
      temperature: z.string().optional(),
      bloodPressure: z.string().optional(),
      pulse: z.string().optional(),
      oxygenSaturation: z.string().optional(),
    })
    .optional(),
});

export const reminderSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(500).optional(),
  type: z.enum(["medication", "appointment", "vitals_check", "other"]).optional(),
  scheduledAt: z.string(),
  repeatPattern: z.enum(["none", "daily", "weekly"]).optional(),
  notifyEmail: z.boolean().optional(),
  scheduleId: z.string().optional(),
});

export const reminderUpdateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(500).optional(),
  scheduledAt: z.string().optional(),
  status: z.enum(["done", "dismissed"]).optional(),
});

export const inviteCaregiverSchema = z.object({
  caregiverEmail: z.string().email("Invalid caregiver email"),
  relation: z.string().optional(),
  authorisedFields: z.array(z.enum(["medications", "schedules", "status_notes", "photos", "vitals"])).default([]),
  purpose: z.string().min(2).optional(),
  expiresAt: z.string(),
});

export const extendConsentSchema = z.object({
  newExpiresAt: z
    .string()
    .min(1, "newExpiresAt is required")
    .refine(v => !isNaN(Date.parse(v)), { message: "newExpiresAt must be a valid date string" })
    .refine(v => new Date(v) > new Date(), { message: "newExpiresAt must be in the future" }),
});

export const photoResolveSchema = z.object({
  status: z.enum(["resolved", "escalated"]),
  reviewNote: z.string().min(2),
});

export { objectId };

// ── Payments (Razorpay) ───────────────────────────────────────────────────
export const createPaymentOrderSchema = z
  .object({
    serviceType: z.enum(["appointment", "invoice", "lab", "pharmacy"]),
    serviceRefId: objectId.optional(),
    patientId: objectId.optional(), // admins acting on behalf of a patient
    appointment: z
      .object({
        doctorId: objectId,
        hospitalId: objectId,
        departmentId: objectId.optional(),
        slot: z.object({
          date: z.string().min(4),
          startTime: z.string().min(4),
          endTime: z.string().min(4),
        }),
        reason: z.string().max(200).optional(),
        concernText: z.string().max(2000).optional(),
      })
      .optional(),
  })
  .refine(
    (d) =>
      d.serviceType === "appointment"
        ? Boolean(d.appointment?.doctorId && d.appointment?.hospitalId && d.appointment?.slot)
        : Boolean(d.serviceRefId),
    {
      message:
        "appointment details are required for appointment payments; serviceRefId is required otherwise.",
      path: ["serviceType"],
    }
  );

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(6),
  razorpay_payment_id: z.string().min(6),
  razorpay_signature: z.string().min(8),
});
