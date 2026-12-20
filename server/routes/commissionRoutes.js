import { Router } from "express";
import { protect }     from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import {
  listSettings,
  getSetting,
  createSetting,
  updateSetting,
  listAllocations,
  getSummary,
} from "../controllers/commissionController.js";

const router = Router();

const superAdminOnly = [protect, requireRole("super_admin")];
const financeRoles   = [protect, requireRole("super_admin", "hospital_admin", "doctor")];

// ── Commission settings (super admin only) ────────────────────────────────
router.get   ("/settings",     ...superAdminOnly, listSettings);
router.get   ("/settings/:id", ...superAdminOnly, getSetting);
router.post  ("/settings",     ...superAdminOnly, createSetting);
router.put   ("/settings/:id", ...superAdminOnly, updateSetting);

// ── Allocation ledger ─────────────────────────────────────────────────────
router.get("/allocations", ...financeRoles, listAllocations);
router.get("/summary",     ...financeRoles, getSummary);

export default router;
