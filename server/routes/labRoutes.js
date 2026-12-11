import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import { upload } from "../middleware/upload.js";
import { labOrderSchema, labResultSchema, updateLabOrderStatusSchema } from "../validators/schemas.js";
import {
  listOrders,
  getOrder,
  createOrder,
  updateOrderStatus,
  listResults,
  getResult,
  uploadResult,
  sendToDoctor,
  reviewResult,
} from "../controllers/labController.js";

const router = Router();

// Orders
router.get("/orders", protect, listOrders);
router.get("/orders/:id", protect, getOrder);
router.post("/orders", protect, requireRole("doctor", "hospital_admin", "super_admin"), validateBody(labOrderSchema), createOrder);
router.patch("/orders/:id/status", protect, requireRole("lab_staff", "doctor", "hospital_admin", "super_admin"), validateBody(updateLabOrderStatusSchema), updateOrderStatus);

// Results
router.get("/results", protect, listResults);
router.get("/results/:id", protect, getResult);
router.post("/results", protect, requireRole("lab_staff", "hospital_admin", "super_admin"), upload.single("file"), validateBody(labResultSchema), uploadResult);
router.patch("/results/:id/send-to-doctor", protect, requireRole("lab_staff", "hospital_admin", "super_admin"), sendToDoctor);
router.patch("/results/:id/review", protect, requireRole("doctor"), reviewResult);

export default router;
