import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { consentSchema } from "../validators/schemas.js";
import {
  listConsents,
  getConsent,
  grantConsent,
  revokeConsent,
} from "../controllers/consentController.js";

const router = Router();

router.get("/", protect, listConsents);
router.get("/:id", protect, getConsent);
router.post("/", protect, validateBody(consentSchema), grantConsent);
router.patch("/:id/revoke", protect, revokeConsent);

export default router;
