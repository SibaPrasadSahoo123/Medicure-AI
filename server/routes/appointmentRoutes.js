import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { appointmentSchema, updateAppointmentStatusSchema } from "../validators/schemas.js";
import {
  listAppointments,
  getAppointment,
  createAppointment,
  updateStatus,
  cancelAppointment,
} from "../controllers/appointmentController.js";

const router = Router();

router.get("/", protect, listAppointments);
router.get("/:id", protect, getAppointment);
router.post("/", protect, validateBody(appointmentSchema), createAppointment);
router.patch("/:id/status", protect, validateBody(updateAppointmentStatusSchema), updateStatus);
router.patch("/:id/cancel", protect, cancelAppointment);

export default router;
