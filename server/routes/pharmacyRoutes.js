import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { dispenseSchema } from "../validators/schemas.js";
import {
  listPharmacyPrescriptions,
  getPharmacyPrescription,
  dispense,
} from "../controllers/pharmacyController.js";

const router = Router();

router.get("/prescriptions", protect, requireRole("pharmacist", "hospital_admin", "super_admin"), listPharmacyPrescriptions);
router.get("/prescriptions/:id", protect, requireRole("pharmacist", "hospital_admin", "super_admin"), getPharmacyPrescription);
router.post("/dispense", protect, requireRole("pharmacist", "hospital_admin", "super_admin"), validateBody(dispenseSchema), dispense);

export default router;
