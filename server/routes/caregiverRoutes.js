import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { caregiverSchema } from "../validators/schemas.js";
import {
  listCaregivers,
  getCaregiver,
  createCaregiver,
  revokeCaregiver,
  listPermissions,
} from "../controllers/caregiverController.js";

const router = Router();

router.get("/", protect, listCaregivers);
router.get("/:id", protect, getCaregiver);
router.post("/", protect, validateBody(caregiverSchema), createCaregiver);
router.patch("/:id/revoke", protect, revokeCaregiver);
router.get("/permissions", protect, listPermissions);

export default router;
