import { Router } from "express";
import { protect }      from "../middleware/auth.js";
import { requireRole }  from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { doctorSchema, scheduleSchema } from "../validators/schemas.js";
import {
  listDoctors,
  getDoctor,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  getSchedules,
  addSchedule,
  removeSchedule,
  getDashboard,
  getPatientContext,
} from "../controllers/doctorController.js";

const router = Router();

// ── Doctor-self routes (must come before /:id) ─────────────────────────────
// Dashboard bundle for the logged-in doctor
router.get("/me/dashboard",                protect, requireRole("doctor"), getDashboard);
// Patient clinical context for the logged-in doctor
router.get("/me/patient/:patientId",       protect, requireRole("doctor"), getPatientContext);

// ── Doctor list / CRUD ─────────────────────────────────────────────────────
router.get("/", protect, listDoctors);
router.get("/:id", protect, getDoctor);
router.post("/",    protect, requireRole("hospital_admin", "super_admin"), validateBody(doctorSchema),           createDoctor);
router.put("/:id",  protect, requireRole("hospital_admin", "super_admin"), validateBody(doctorSchema.partial()), updateDoctor);
router.delete("/:id", protect, requireRole("hospital_admin", "super_admin"), deleteDoctor);

// ── Schedules ──────────────────────────────────────────────────────────────
router.get("/:id/schedules",                      protect, getSchedules);
router.post("/:id/schedules",                     protect, requireRole("hospital_admin", "super_admin", "doctor"), validateBody(scheduleSchema), addSchedule);
router.delete("/:id/schedules/:scheduleId",       protect, requireRole("hospital_admin", "super_admin", "doctor"), removeSchedule);

export default router;
