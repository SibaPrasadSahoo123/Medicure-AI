import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { listNotifications, markRead, markAllRead } from "../controllers/notificationController.js";

const router = Router();

router.get("/", protect, listNotifications);
router.patch("/:id/read", protect, markRead);
router.patch("/read-all", protect, markAllRead);

export default router;
