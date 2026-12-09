import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { prescriptionSchema } from "../validators/schemas.js";
import {
  listPrescriptions,
  getPrescription,
  createPrescription,
  approvePrescription,
} from "../controllers/prescriptionController.js";

const router = Router();

router.get("/", protect, listPrescriptions);
router.get("/:id", protect, getPrescription);
router.post("/", protect, requireRole("doctor"), validateBody(prescriptionSchema), createPrescription);
router.patch("/:id/approve", protect, requireRole("doctor"), approvePrescription);

export default router;
