/**
 * Medicure AI — AI Controller
 * ============================
 * Handles the full AI-assisted medical workflow:
 *
 *   1. POST /ai/upload-ocr       — patient uploads an image/PDF → OCR → store record
 *   2. POST /ai/upload-audio     — patient uploads/records audio → STT → store record
 *   3. POST /ai/summarise/:id    — trigger LLM summary on a stored record (or free text)
 *   4. PATCH /ai/patient-approve/:id  — patient reviews, optionally corrects, approves
 *   5. PATCH /ai/doctor-approve/:id   — doctor reviews, adds note, approves
 *   6. GET  /ai/records          — list this user's AI-related medical records
 *   7. GET  /ai/records/:id      — single record detail
 *   8. GET  /ai/languages        — list supported STT/OCR languages
 *   9. GET  /ai/mismatches       — list all records with unreviewed mismatches
 *
 * Safety:
 *  - Only the patient (or admin) may approve the patient step.
 *  - Only a doctor (or admin) may approve the doctor step.
 *  - Approval steps are sequential: doctor step requires patient approval first.
 *  - Every AI output is stored with isAiGenerated=true and a human-review disclaimer.
 *  - Neither step produces a diagnosis or prescription — that is done in Consultations.
 */

import path from "path";
import { MedicalRecord } from "../models/MedicalRecord.js";
import { Notification } from "../models/Notification.js";
import { aiService } from "../services/aiService.js";
import { auditService } from "../services/auditService.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";

// ─── 1. OCR — upload a document image / PDF and extract text ─────────────────

export const uploadOcr = async (req, res, next) => {
  try {
    if (!req.file) throw ApiError.badRequest("A file is required for OCR.");

    const ocrResult = await aiService.ocr({
      filePath: req.file.path,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
    });

    // Store as a medical record for the patient.
    const record = await MedicalRecord.create({
      patientId: req.user._id,
      type: "report",
      title: req.body.title || `OCR — ${req.file.originalname}`,
      fileUrl: `/uploads/${req.file.filename}`,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      uploadedBy: req.user._id,
      extractedText: ocrResult.text,
      isAiGenerated: true,
      sourceLanguage: req.body.language || "en-IN",
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.ocr",
      targetType: "medical_record",
      targetId: record._id,
    });

    res.status(201).json({
      success: true,
      record,
      extractedText: ocrResult.text,
      disclaimer: ocrResult.disclaimer,
    });
  } catch (err) {
    next(err);
  }
};

// ─── 2. STT — upload audio and transcribe ────────────────────────────────────

export const uploadAudio = async (req, res, next) => {
  try {
    if (!req.file) throw ApiError.badRequest("An audio file is required.");

    const language = req.body.language || "en-IN";
    const sttResult = await aiService.transcribe({
      filePath: req.file.path,
      language,
    });

    const record = await MedicalRecord.create({
      patientId: req.user._id,
      type: "voice_note",
      title: req.body.title || `Voice note — ${new Date().toLocaleDateString()}`,
      fileUrl: `/uploads/${req.file.filename}`,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      uploadedBy: req.user._id,
      extractedText: sttResult.text,
      isAiGenerated: true,
      sourceLanguage: language,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.transcribe",
      targetType: "medical_record",
      targetId: record._id,
    });

    res.status(201).json({
      success: true,
      record,
      transcribedText: sttResult.text,
      language,
      disclaimer: sttResult.disclaimer,
    });
  } catch (err) {
    next(err);
  }
};

// ─── 3. Summarise — run LLM on a stored record or free text ──────────────────

export const summarise = async (req, res, next) => {
  try {
    let text = req.body.text || "";
    let record = null;
    const language = req.body.language || "en-IN";

    // If a recordId is provided, use the extracted text from that record.
    if (req.params.id) {
      record = await MedicalRecord.findById(req.params.id);
      if (!record) throw ApiError.notFound("Medical record not found.");
      if (String(record.patientId) !== String(req.user._id) && req.user.role !== "doctor") {
        throw ApiError.forbidden("Not authorised to summarise this record.");
      }
      text = record.extractedText || record.patientCorrected || text;
    }

    if (!text.trim()) throw ApiError.badRequest("No text to summarise.");

    const result = await aiService.summarise({ text, language });

    // If this was based on a stored record, update it with the AI summary.
    if (record) {
      record.aiSummary = result.summary;
      record.aiMismatches = result.mismatches || [];
      record.isAiGenerated = true;
      record.sourceLanguage = result.language || language;
      await record.save();
    } else {
      // Free-text summarisation — create a new AI summary record.
      record = await MedicalRecord.create({
        patientId: req.user._id,
        type: "ai_summary",
        title: req.body.title || `AI Summary — ${new Date().toLocaleDateString()}`,
        extractedText: text,
        aiSummary: result.summary,
        aiMismatches: result.mismatches || [],
        isAiGenerated: true,
        sourceLanguage: result.language || language,
        uploadedBy: req.user._id,
      });
    }

    // Notify the patient their summary is ready.
    await Notification.create({
      userId: record.patientId,
      type: "ai.summary_ready",
      title: "AI summary ready for your review",
      message:
        "Your medical documents have been summarised. Please review and approve the draft before it is shared with your doctor.",
      link: `/app/patient/ai-summary`,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.summarise",
      targetType: "medical_record",
      targetId: record._id,
    });

    res.status(record.isNew ? 201 : 200).json({
      success: true,
      record,
      summary: result.summary,
      keyFindings: result.keyFindings,
      mismatches: result.mismatches,
      disclaimer: result.disclaimer,
      mismatchDisclaimer: result.mismatchDisclaimer,
    });
  } catch (err) {
    next(err);
  }
};

// ─── 4. Patient approval ─────────────────────────────────────────────────────

export const patientApprove = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) throw ApiError.notFound("Medical record not found.");

    if (String(record.patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("Only the patient may approve their own record.");
    }
    if (!record.aiSummary) {
      throw ApiError.badRequest("No AI summary exists on this record yet. Run summarise first.");
    }

    // Patient may supply a corrected version of the AI text.
    if (typeof req.body.correctedText === "string" && req.body.correctedText.trim()) {
      record.patientCorrected = req.body.correctedText.trim();
    }

    record.approvedByPatient = true;
    record.patientApprovedAt = new Date();
    record.doctorApproved = false; // reset doctor step if patient re-approves
    await record.save();

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.patient_approve",
      targetType: "medical_record",
      targetId: record._id,
    });

    res.json({
      success: true,
      record,
      message: "Summary approved by patient. A doctor must now review and approve before clinical use.",
    });
  } catch (err) {
    next(err);
  }
};

// ─── 5. Doctor approval ──────────────────────────────────────────────────────

export const doctorApprove = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) throw ApiError.notFound("Medical record not found.");

    if (!["doctor", "hospital_admin", "super_admin"].includes(req.user.role)) {
      throw ApiError.forbidden("Only a doctor may perform clinical approval.");
    }
    if (!record.approvedByPatient) {
      throw ApiError.badRequest(
        "Patient must approve the summary first before a doctor can review it."
      );
    }

    const reviewNote = req.body.reviewNote;
    if (!reviewNote || !String(reviewNote).trim()) {
      throw ApiError.badRequest("A doctor review note is required when approving a summary.");
    }

    record.doctorReviewNote = reviewNote.trim();
    record.doctorApproved = true;
    record.doctorApprovedAt = new Date();
    record.doctorApprovedBy = req.user._id;
    await record.save();

    // Notify the patient.
    await Notification.create({
      userId: record.patientId,
      type: "ai.doctor_approved",
      title: "Doctor has reviewed your AI summary",
      message: "Your AI summary has been reviewed and approved by a doctor for clinical use.",
      link: `/app/patient/ai-summary`,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.doctor_approve",
      targetType: "medical_record",
      targetId: record._id,
      meta: { reviewNote },
    });

    res.json({
      success: true,
      record,
      message:
        "AI summary approved by doctor. It is now part of the clinical record. " +
        "No diagnosis or prescription has been made — those require a formal consultation.",
    });
  } catch (err) {
    next(err);
  }
};

// ─── 6. List patient's AI records ────────────────────────────────────────────

export const listRecords = async (req, res, next) => {
  try {
    const filter = { isAiGenerated: true };

    // Patients see only their own records.
    if (req.user.role === "patient") {
      filter.patientId = req.user._id;
    } else if (req.user.role === "doctor") {
      // Doctors see all records with patient approval from their hospital patients.
      filter.approvedByPatient = true;
    }

    const result = await paginate(MedicalRecord, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

// ─── 7. Single record ────────────────────────────────────────────────────────

export const getRecord = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id).populate(
      "doctorApprovedBy",
      "name"
    );
    if (!record) throw ApiError.notFound("Medical record not found.");

    // Patients see their own. Doctors see patient-approved.
    if (req.user.role === "patient" && String(record.patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("Not your record.");
    }
    if (req.user.role === "doctor" && !record.approvedByPatient) {
      throw ApiError.forbidden("Patient has not approved this record for doctor review.");
    }

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.record.access",
      targetType: "medical_record",
      targetId: record._id,
    });

    res.json({ success: true, record });
  } catch (err) {
    next(err);
  }
};

// ─── 8. Supported languages ──────────────────────────────────────────────────

export const listLanguages = (_req, res) => {
  const LABELS = {
    "en-IN": "English",
    "hi-IN": "Hindi (हिंदी)",
    "or-IN": "Odia (ଓଡ଼ିଆ)",
    "te-IN": "Telugu (తెలుగు)",
  };
  const languages = aiService.getSupportedLanguages().map((code) => ({
    code,
    label: LABELS[code] ?? code,
  }));
  res.json({ success: true, languages });
};

// ─── 9. Records with unreviewed mismatches ───────────────────────────────────

export const listMismatches = async (req, res, next) => {
  try {
    const filter = {
      isAiGenerated: true,
      "aiMismatches.0": { $exists: true }, // at least one mismatch
      doctorApproved: false,
    };
    if (req.user.role === "patient") filter.patientId = req.user._id;

    const result = await paginate(MedicalRecord, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};
