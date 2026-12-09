import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { listAuditLogs } from "../controllers/auditController.js";

const router = Router();

// Super admin only.
router.get("/", protect, requireRole("super_admin"), listAuditLogs);

export default router;
