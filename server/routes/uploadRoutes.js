import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { getAvatarSignature, deleteAvatar } from "../controllers/uploadController.js";

const router = Router();

// All upload routes require authentication.

// Generate a Cloudinary signed-upload payload for the authenticated user.
router.post("/avatar-signature", protect, getAvatarSignature);

// Delete the authenticated user's Cloudinary avatar and clear the DB field.
router.delete("/avatar", protect, deleteAvatar);

export default router;
