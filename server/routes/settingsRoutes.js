import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { getSettings, putSettings, patchSettings } from "../controllers/settingsController.js";

const router = Router();
router.get("/",   protect, getSettings);
router.put("/",   protect, putSettings);
router.patch("/", protect, patchSettings);

export default router;
