import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { consultationSchema } from "../validators/schemas.js";
import {
  listConsultations,
  getConsultation,
  createConsultation,
  updateConsultation,
} from "../controllers/consultationController.js";

const router = Router();

router.get("/", protect, listConsultations);
router.get("/:id", protect, getConsultation);
router.post("/", protect, requireRole("doctor", "hospital_admin", "super_admin"), validateBody(consultationSchema), createConsultation);
router.put("/:id", protect, requireRole("doctor", "hospital_admin", "super_admin"), validateBody(consultationSchema.partial()), updateConsultation);

export default router;
