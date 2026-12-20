import { Router } from "express";
import authRoutes from "./authRoutes.js";
import hospitalRoutes from "./hospitalRoutes.js";
import doctorRoutes from "./doctorRoutes.js";
import patientRoutes from "./patientRoutes.js";
import appointmentRoutes from "./appointmentRoutes.js";
import consultationRoutes from "./consultationRoutes.js";
import prescriptionRoutes from "./prescriptionRoutes.js";
import labRoutes from "./labRoutes.js";
import pharmacyRoutes from "./pharmacyRoutes.js";
import caregiverRoutes from "./caregiverRoutes.js";
import consentRoutes from "./consentRoutes.js";
import aiRoutes from "./aiRoutes.js";
import notificationRoutes from "./notificationRoutes.js";
import auditRoutes from "./auditRoutes.js";
import staffRoutes from "./staffRoutes.js";
import userRoutes from "./userRoutes.js";
import invoiceRoutes from "./invoiceRoutes.js";
import settingsRoutes from "./settingsRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import uploadRoutes from "./uploadRoutes.js";
import vitalsRoutes from "./vitalsRoutes.js";
import timelineRoutes from "./timelineRoutes.js";
import commissionRoutes from "./commissionRoutes.js";

const router = Router();

router.get("/health", (_req, res) =>
  res.json({ success: true, status: "ok", service: "medicure-ai-api" })
);

router.use("/auth", authRoutes);
router.use("/hospitals", hospitalRoutes);
router.use("/doctors", doctorRoutes);
router.use("/patients", patientRoutes);
router.use("/appointments", appointmentRoutes);
router.use("/consultations", consultationRoutes);
router.use("/prescriptions", prescriptionRoutes);
router.use("/lab", labRoutes);
router.use("/pharmacy", pharmacyRoutes);
router.use("/caregivers", caregiverRoutes);
router.use("/consents", consentRoutes);
router.use("/ai", aiRoutes);
router.use("/notifications", notificationRoutes);
router.use("/audit-logs", auditRoutes);
router.use("/staff", staffRoutes);
router.use("/users", userRoutes);
router.use("/invoices", invoiceRoutes);
router.use("/settings", settingsRoutes);
router.use("/payments", paymentRoutes);
router.use("/upload", uploadRoutes);
router.use("/vitals", vitalsRoutes);
router.use("/timeline", timelineRoutes);
router.use("/commissions", commissionRoutes);

export default router;
