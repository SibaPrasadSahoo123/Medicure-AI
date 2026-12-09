import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { patientProfileSchema } from "../validators/schemas.js";
import {
  listPatients,
  getPatient,
  updatePatient,
  getPatientRecords,
  getMyProfile,
  upsertMyProfile,
} from "../controllers/patientController.js";

const router = Router();

// Profile of the logged-in patient.
router.get("/me", protect, getMyProfile);
router.put("/me", protect, validateBody(patientProfileSchema.partial()), upsertMyProfile);

router.get("/", protect, listPatients);
router.get("/:id", protect, getPatient);
router.put("/:id", protect, validateBody(patientProfileSchema.partial()), updatePatient);
router.get("/:id/records", protect, getPatientRecords);

export default router;
