import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { getTimeline } from "../controllers/timelineController.js";

const router = Router();

// GET /api/timeline?patientId=&limit=&page=&types=
router.get("/", protect, getTimeline);

export default router;
