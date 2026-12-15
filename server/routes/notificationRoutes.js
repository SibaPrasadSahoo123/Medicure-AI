import { Router } from "express";
import { protect } from "../middleware/auth.js";
import {
  listNotifications,
  unreadCount,
  markRead,
  markAllRead,
} from "../controllers/notificationController.js";

const router = Router();

router.get("/",             protect, listNotifications);
router.get("/unread-count", protect, unreadCount);
// IMPORTANT: /read-all must come before /:id/read so Express doesn't
// interpret "read-all" as a dynamic id segment.
router.patch("/read-all",   protect, markAllRead);
router.patch("/:id/read",   protect, markRead);

export default router;
