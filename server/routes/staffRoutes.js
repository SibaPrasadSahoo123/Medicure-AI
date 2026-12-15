import { Router }      from "express";
import { protect }     from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody }from "../middleware/validate.js";
import { z }           from "zod";
import {
  listStaff, getStaff, addStaff, updateStaff, setStaffStatus, resetStaffPassword,
  listHospitalDepartments, createDepartment, getDepartment,
  updateDepartment, deleteDepartment, getDepartmentStaff,
  listHospitalSchedules, getDoctorSchedules,
  addDoctorSchedule, updateDoctorSchedule, deleteDoctorSchedule, setDoctorSchedules,
} from "../controllers/staffController.js";

const HA = [protect, requireRole("hospital_admin", "super_admin")];

// ── Schemas ──────────────────────────────────────────────────────────────────
const addStaffSchema = z.object({
  name:            z.string().min(2).max(80),
  email:           z.string().email(),
  phone:           z.string().min(7).max(20).optional(),
  password:        z.string().min(6).optional(),
  role:            z.enum(["doctor", "nurse", "laboratory_staff", "lab_staff", "pharmacist"]),
  departmentId:    z.string().optional(),
  specialization:  z.string().optional(),
  qualifications:  z.string().optional(),
  experienceYears: z.number().min(0).optional(),
  consultationFee: z.number().min(0).optional(),
  consultMode:     z.enum(["in-person", "video", "both"]).optional(),
  bio:             z.string().optional(),
});

const deptSchema = z.object({
  name:          z.string().min(2).max(100),
  description:   z.string().max(500).optional(),
  headDoctorId:  z.string().optional(),
});

const scheduleSchema = z.object({
  dayOfWeek:       z.number().int().min(0).max(6),
  startTime:       z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm"),
  endTime:         z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm"),
  slotDurationMin: z.number().int().min(5).max(120).optional(),
  isAvailable:     z.boolean().optional(),
});

const bulkScheduleSchema = z.object({
  schedules: z.array(scheduleSchema),
});

const router = Router();

// ── Departments ───────────────────────────────────────────────────────────────
router.get   ("/departments",          ...HA, listHospitalDepartments);
router.post  ("/departments",          ...HA, validateBody(deptSchema), createDepartment);
router.get   ("/departments/:id",      ...HA, getDepartment);
router.patch ("/departments/:id",      ...HA, validateBody(deptSchema.partial()), updateDepartment);
router.delete("/departments/:id",      ...HA, deleteDepartment);
router.get   ("/departments/:id/staff",...HA, getDepartmentStaff);

// ── Doctor Schedules ──────────────────────────────────────────────────────────
router.get   ("/schedules",                                        ...HA, listHospitalSchedules);
router.get   ("/schedules/doctor/:doctorId",                       ...HA, getDoctorSchedules);
router.post  ("/schedules/doctor/:doctorId",                       ...HA, validateBody(scheduleSchema),      addDoctorSchedule);
router.put   ("/schedules/doctor/:doctorId",                       ...HA, validateBody(bulkScheduleSchema),  setDoctorSchedules);
router.patch ("/schedules/:scheduleId",                            ...HA, validateBody(scheduleSchema.partial()), updateDoctorSchedule);
router.delete("/schedules/:scheduleId",                            ...HA, deleteDoctorSchedule);

// ── Staff CRUD ────────────────────────────────────────────────────────────────
router.get   ("/",                ...HA, listStaff);
router.get   ("/:id",             ...HA, getStaff);
router.post  ("/",                ...HA, validateBody(addStaffSchema), addStaff);
router.patch ("/:id",             ...HA, validateBody(addStaffSchema.partial()), updateStaff);
router.patch ("/:id/status",      ...HA, validateBody(z.object({ status: z.enum(["active","inactive"]) })), setStaffStatus);
router.patch ("/:id/reset-password", ...HA, validateBody(z.object({ newPassword: z.string().min(6) })), resetStaffPassword);

export default router;
