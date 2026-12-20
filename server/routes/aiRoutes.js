import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { upload } from "../middleware/upload.js";
import {
  uploadOcr,
  uploadAudio,
  summarise,
  patientApprove,
  doctorApprove,
  doctorReject,
  analyzeSymptoms,
  listRecords,
  getRecord,
  listLanguages,
  listMismatches,
} from "../controllers/aiController.js";

const router = Router();

// All AI routes are protected server-side. Keys never reach the client.

// ── Supported languages (no AI call, safe for all roles) ──────────────────
router.get("/languages", protect, listLanguages);

// ── Patient uploads ────────────────────────────────────────────────────────
// Upload an image/PDF → OCR extraction
router.post(
  "/upload-ocr",
  protect,
  requireRole("patient", "hospital_admin", "super_admin"),
  upload.single("file"),
  uploadOcr
);

// Upload/record audio → speech-to-text
router.post(
  "/upload-audio",
  protect,
  requireRole("patient", "hospital_admin", "super_admin"),
  upload.single("audio"),
  uploadAudio
);

// ── LLM summarisation ──────────────────────────────────────────────────────
// Summarise a stored record by id
router.post(
  "/summarise/:id",
  protect,
  requireRole("patient", "doctor", "hospital_admin", "super_admin"),
  summarise
);

// Summarise free text (no existing record)
router.post(
  "/summarise",
  protect,
  requireRole("patient", "doctor", "hospital_admin", "super_admin"),
  summarise
);

// ── Gemini symptom analysis (patient-confirmed input) ─────────────────────
router.post(
  "/analyze-symptoms",
  protect,
  requireRole("patient", "hospital_admin", "super_admin"),
  analyzeSymptoms
);

// ── Patient review & approval ─────────────────────────────────────────────
router.patch(
  "/patient-approve/:id",
  protect,
  requireRole("patient"),
  patientApprove
);

// ── Doctor clinical approval ──────────────────────────────────────────────
router.patch(
  "/doctor-approve/:id",
  protect,
  requireRole("doctor", "hospital_admin", "super_admin"),
  doctorApprove
);

// ── Doctor clinical rejection (patient is notified) ───────────────────────
router.patch(
  "/doctor-reject/:id",
  protect,
  requireRole("doctor", "hospital_admin", "super_admin"),
  doctorReject
);

// ── Record listing ────────────────────────────────────────────────────────
router.get("/records", protect, listRecords);
router.get("/records/:id", protect, getRecord);

// ── Mismatch alerts ───────────────────────────────────────────────────────
router.get("/mismatches", protect, listMismatches);

export default router;
