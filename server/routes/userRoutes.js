import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { listUsers, getUser, deactivateUser } from "../controllers/userController.js";

const router = Router();

// Super admin platform-user management.
router.get("/", protect, requireRole("super_admin"), listUsers);
router.get("/:id", protect, requireRole("super_admin"), getUser);
router.patch("/:id/deactivate", protect, requireRole("super_admin"), deactivateUser);

export default router;
