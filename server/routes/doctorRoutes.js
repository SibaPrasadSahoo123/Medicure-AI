import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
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
} from "../controllers/doctorController.js";

const router = Router();

router.get("/", protect, listDoctors);
router.get("/:id", protect, getDoctor);

// Hospital admins (and super admin) manage doctor profiles.
router.post("/", protect, requireRole("hospital_admin", "super_admin"), validateBody(doctorSchema), createDoctor);
router.put("/:id", protect, requireRole("hospital_admin", "super_admin"), validateBody(doctorSchema.partial()), updateDoctor);
router.delete("/:id", protect, requireRole("hospital_admin", "super_admin"), deleteDoctor);

// Schedules.
router.get("/:id/schedules", protect, getSchedules);
router.post("/:id/schedules", protect, requireRole("hospital_admin", "super_admin", "doctor"), validateBody(scheduleSchema), addSchedule);
router.delete("/:id/schedules/:scheduleId", protect, requireRole("hospital_admin", "super_admin", "doctor"), removeSchedule);

export default router;
