import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  firebaseAuthSchema,
} from "../validators/schemas.js";
import {
  register,
  login,
  logout,
  me,
  updateMe,
  deleteMe,
  refresh,
  firebaseAuth,
} from "../controllers/authController.js";

const router = Router();

router.post("/register", validateBody(registerSchema), register);
router.post("/login", validateBody(loginSchema), login);
router.post("/logout", protect, logout);
router.get("/me", protect, me);
router.put("/me", protect, updateMe);
router.delete("/me", protect, deleteMe);
router.post("/refresh", validateBody(refreshTokenSchema), refresh);

// Firebase Authentication — verify Firebase ID token and sync with MongoDB.
// Uses a lightweight validator (no password required; token IS the credential).
router.post("/firebase", validateBody(firebaseAuthSchema), firebaseAuth);

export default router;
