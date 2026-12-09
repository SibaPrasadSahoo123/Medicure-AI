import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { createHospitalSchema, updateHospitalSchema } from "../validators/schemas.js";
import {
  listHospitals,
  getHospital,
  createHospital,
  updateHospital,
  approveHospital,
  rejectHospital,
  deleteHospital,
} from "../controllers/hospitalController.js";

const router = Router();

// Anyone authenticated may list hospitals (e.g. patient search).
router.get("/", protect, listHospitals);
router.get("/:id", protect, getHospital);

// Super admin only: create, approve, reject, delete.
router.post("/", protect, requireRole("super_admin"), validateBody(createHospitalSchema), createHospital);
router.put("/:id", protect, requireRole("super_admin"), validateBody(updateHospitalSchema), updateHospital);
router.patch("/:id/approve", protect, requireRole("super_admin"), approveHospital);
router.patch("/:id/reject", protect, requireRole("super_admin"), rejectHospital);
router.delete("/:id", protect, requireRole("super_admin"), deleteHospital);

export default router;
