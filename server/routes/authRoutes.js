import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
} from "../validators/schemas.js";
import {
  register,
  login,
  logout,
  me,
  updateMe,
  refresh,
} from "../controllers/authController.js";

const router = Router();

router.post("/register", validateBody(registerSchema), register);
router.post("/login", validateBody(loginSchema), login);
router.post("/logout", protect, logout);
router.get("/me", protect, me);
router.put("/me", protect, updateMe);
router.post("/refresh", validateBody(refreshTokenSchema), refresh);

export default router;
