import { Router } from "express";
import { protect }     from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { listVitals, createVitals, getLatestVitals } from "../controllers/vitalsController.js";

const router = Router();

// ── Latest reading ─────────────────────────────────────────────────────────
router.get(
  "/latest",
  protect,
  getLatestVitals
);

// ── Time-series list ───────────────────────────────────────────────────────
router.get(
  "/",
  protect,
  listVitals
);

// ── Create a new vitals record ─────────────────────────────────────────────
router.post(
  "/",
  protect,
  requireRole("patient", "nurse", "doctor", "hospital_admin", "super_admin"),
  createVitals
);

export default router;
