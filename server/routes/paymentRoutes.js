import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { validateBody } from "../middleware/validate.js";
import {
  createPaymentOrderSchema,
  verifyPaymentSchema,
} from "../validators/schemas.js";
import {
  getConfig,
  createOrder,
  verifyPayment,
  listPayments,
  getPayment,
} from "../controllers/paymentController.js";

const router = Router();

// NOTE: the webhook route is mounted separately in app.js with express.raw so
// the raw request body is available for HMAC verification. It must NOT be
// registered here (the global express.json parser would consume the body).

// Public checkout configuration — returns only the PUBLIC Razorpay key id.
router.get("/config", protect, getConfig);

// Create a Razorpay order for a payable service (amounts computed server-side).
router.post(
  "/create-order",
  protect,
  requireRole("patient", "hospital_admin", "super_admin"),
  validateBody(createPaymentOrderSchema),
  createOrder
);

// Verify a completed checkout. Signature-gated; never trusts the browser alone.
router.post(
  "/verify",
  protect,
  requireRole("patient", "hospital_admin", "super_admin"),
  validateBody(verifyPaymentSchema),
  verifyPayment
);

// Payment history — patients see their own; admins scoped/all.
router.get("/", protect, listPayments);
router.get("/:id", protect, getPayment);

export default router;
