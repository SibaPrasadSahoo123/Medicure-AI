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
import { Appointment } from "../models/Appointment.js";
import { User } from "../models/User.js";
import { aiService } from "../services/aiService.js";
import { geminiService } from "../services/geminiService.js";
import { auditService } from "../services/auditService.js";
import { logger } from "../utils/logger.js";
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

    // Guard against empty / silent recordings reaching the transcription API.
    if (!req.file.size || req.file.size < 1000) {
      throw ApiError.badRequest(
        "The recording appears to be empty (no audio captured). Please check your " +
        "microphone and record again."
      );
    }

    const language = req.body.language || "en-IN";
    const sttResult = await aiService.transcribe({
      filePath: req.file.path,
      language,
      mimeType: req.file.mimetype, // may be "audio/webm;codecs=opus"
    });

    // A configured provider must return actual speech — never proceed with blank text.
    if (!sttResult.text || !sttResult.text.trim()) {
      throw ApiError.badRequest(
        "No speech was detected in the recording. It may be silent or too noisy — " +
        "please record again and speak clearly."
      );
    }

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

    // If a recordId is provided, summarise THAT record.
    if (req.params.id) {
      record = await MedicalRecord.findById(req.params.id);
      if (!record) throw ApiError.notFound("Medical record not found.");
      if (String(record.patientId) !== String(req.user._id) && req.user.role !== "doctor") {
        throw ApiError.forbidden("Not authorised to summarise this record.");
      }

      // The patient confirms/edits the transcription BEFORE analysis. A confirmed
      // transcription sent in the request body always takes precedence over the
      // raw STT output, and is persisted as the patient-corrected text.
      if (typeof req.body.text === "string" && req.body.text.trim()) {
        text = req.body.text.trim();
        record.patientCorrected = text;
      } else {
        text = record.patientCorrected || record.extractedText || text;
      }
    }

    if (!text.trim()) throw ApiError.badRequest("No text to summarise.");

    const result = await aiService.summarise({ text, language });

    // If this was based on a stored record, update it with the AI summary.
    if (record) {
      record.aiSummary = result.summary;
      record.aiMismatches = result.mismatches || [];
      record.isAiGenerated = true;
      record.sourceLanguage = result.language || language;
      if (result.sections) record.metadata = { ...(record.metadata ?? {}), sections: result.sections };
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
        metadata: result.sections ? { sections: result.sections } : undefined,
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
      sections: result.sections,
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
    record.metadata = {
      ...(record.metadata ?? {}),
      reviewStatus: "approved",
      assignedDoctorId: String(req.user._id),
    };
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
  res.json({
    success: true,
    languages,
    // Honest capability flags: false means the pipeline fails with a clear
    // configuration error instead of inventing output.
    sttConfigured: aiService.isSttConfigured(),
    geminiConfigured: geminiService.isGeminiConfigured(),
    geminiModel: geminiService.getGeminiModel(),
  });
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

// ─── 10. Gemini symptom analysis (patient-confirmed input) ────────────────────

/**
 * POST /ai/analyze-symptoms
 *
 * Body: { patientId?: string, symptoms: string, language: string }
 *
 * Workflow:
 *  1. `protect` verified the caller's Firebase/JWT identity.
 *  2. Ownership: a patient may only analyse their own symptoms; admins may
 *     act on behalf of an existing patient; doctors may NOT submit symptoms.
 *  3. Input validation (non-empty, length-bounded, language bounded).
 *  4. geminiService.analyzePatientSymptoms runs the medically-constrained
 *     prompt and returns schema-validated JSON.
 *  5. The validated analysis is persisted on the existing MedicalRecord
 *     collection (type "ai_summary") with pending_review status.
 *  6. Authorised doctors (those with appointments for this patient) get a
 *     notification so the record enters their review queue.
 */
export const analyzeSymptoms = async (req, res, next) => {
  try {
    const { patientId, symptoms, language, sourceRecordId } = req.body ?? {};

    // ── Ownership validation ────────────────────────────────────────────
    let ownerUserId = req.user._id;
    if (req.user.role === "patient") {
      if (patientId && String(patientId) !== String(req.user._id)) {
        throw ApiError.forbidden(
          "Patients may only submit symptoms for their own account."
        );
      }
    } else if (["hospital_admin", "super_admin"].includes(req.user.role)) {
      if (!patientId) {
        throw ApiError.badRequest("patientId is required when submitting on behalf of a patient.");
      }
      const owner = await User.findById(patientId);
      if (!owner || owner.role !== "patient") {
        throw ApiError.badRequest("patientId does not reference a patient account.");
      }
      ownerUserId = owner._id;
    } else {
      throw ApiError.forbidden("Only patients (or administrators) may submit symptom analyses.");
    }

    // ── Input validation ────────────────────────────────────────────────
    const confirmed = typeof symptoms === "string" ? symptoms.trim() : "";
    if (!confirmed) {
      throw ApiError.badRequest("Confirmed symptom text is required.");
    }
    if (confirmed.length > 8000) {
      throw ApiError.badRequest("Symptom text is too long (maximum 8000 characters).");
    }
    const lang = typeof language === "string" && language.trim() ? language.trim().slice(0, 40) : "English";

    // ── Duplicate-submission guard ─────────────────────────────────────
    // When the analysis targets an existing voice/OCR record, that record IS
    // the dedup key: replayed requests return its stored analysis instead of
    // creating a second record.
    if (sourceRecordId) {
      const linked = await MedicalRecord.findById(sourceRecordId);
      if (!linked) throw ApiError.notFound("Source voice/report record not found.");
      if (String(linked.patientId) !== String(ownerUserId)) {
        throw ApiError.forbidden("You can only analyse your own recordings.");
      }
      if (linked.metadata?.geminiAnalysis) {
        return res.status(200).json({
          success: true,
          record: linked,
          analysis: linked.metadata.geminiAnalysis,
          summary: linked.aiSummary,
          urgencyLevel: linked.metadata.geminiAnalysis?.urgencyLevel ?? null,
          disclaimer: linked.metadata.geminiAnalysis?.disclaimer,
          deduplicated: true,
        });
      }
    } else {
      // Identical confirmed text from the same patient within a short window
      // returns the existing record instead of creating a duplicate.
      const since = new Date(Date.now() - 2 * 60 * 1000);
      const existing = await MedicalRecord.findOne({
        patientId: ownerUserId,
        type: "ai_summary",
        extractedText: confirmed,
        createdAt: { $gte: since },
      }).sort({ createdAt: -1 });
      if (existing) {
        return res.status(200).json({
          success: true,
          record: existing,
          analysis: existing.metadata?.geminiAnalysis ?? null,
          summary: existing.aiSummary,
          urgencyLevel: existing.metadata?.geminiAnalysis?.urgencyLevel ?? null,
          disclaimer: existing.metadata?.geminiAnalysis?.disclaimer,
          deduplicated: true,
        });
      }
    }

    // ── Gemini analysis (validated inside the service) ──────────────────
    const { analysis, summaryText, model } = await geminiService.analyzePatientSymptoms({
      confirmedSymptoms: confirmed,
      language: lang,
    });

    // ── Persist on the existing collection ─────────────────────────────
    let record;
    try {
      if (sourceRecordId) {
        // Attach the analysis to the voice_note / report record so the audio
        // file reference, transcript and AI summary live on ONE patient record.
        record = await MedicalRecord.findById(sourceRecordId);
        if (!record) throw new Error("missing record");
        record.patientCorrected = confirmed;   // patient-confirmed transcript
        record.aiSummary = summaryText;
        record.isAiGenerated = true;
        record.sourceLanguage = lang;
        record.approvedByPatient = true;
        record.patientApprovedAt = new Date();
        record.doctorApproved = false;
        record.metadata = {
          ...(record.metadata ?? {}),
          geminiAnalysis: analysis,
          geminiModel: model,
          reviewStatus: "pending_review",
          recordedVia: "voice_or_document",
        };
        await record.save();
      } else {
        record = await MedicalRecord.create({
          patientId: ownerUserId,
          type: "ai_summary",
          title: req.body.title || `Gemini symptom analysis — ${new Date().toLocaleDateString()}`,
          extractedText: confirmed,          // original patient-reported symptoms
          patientCorrected: confirmed,       // patient-confirmed text
          aiSummary: summaryText,
          isAiGenerated: true,
          sourceLanguage: lang,
          uploadedBy: req.user._id,
          approvedByPatient: true,           // symptoms were confirmed before submission
          patientApprovedAt: new Date(),
          doctorApproved: false,
          metadata: {
            geminiAnalysis: analysis,
            geminiModel: model,
            reviewStatus: "pending_review",
          },
        });
      }
    } catch (dbErr) {
      // Surface DB failure clearly — the patient must know nothing was saved.
      logger?.error?.("[analyzeSymptoms] save failed:", dbErr?.message ?? "");
      throw new ApiError(500,
        "The Gemini analysis succeeded but saving it failed. Please retry — nothing was stored."
      );
    }

    // ── Notify authorised doctors for this patient ──────────────────────
    try {
      const doctorIds = await Appointment.distinct("doctorId", { patientId: ownerUserId });
      const targets = doctorIds.filter(Boolean);
      if (targets.length) {
        await Notification.insertMany(
          targets.map((doctorUserId) => ({
            userId: doctorUserId,
            type: "ai.summary_pending_review",
            title: "New AI symptom summary pending your review",
            message:
              "A patient submitted confirmed symptoms and Gemini generated a structured summary. " +
              "Open AI Summaries to review, add your clinical note, then approve or reject.",
            link: "/app/doctor/ai-summaries",
          }))
        );
      }
    } catch (notifyErr) {
      // Notification failure must not lose the saved analysis.
      logger?.warn?.("[analyzeSymptoms] doctor notification failed:", notifyErr?.message ?? "");
    }

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.gemini.analyze",
      targetType: "medical_record",
      targetId: record._id,
      meta: { language: lang, geminiModel: model, urgency: analysis.urgencyLevel },
    });

    res.status(201).json({
      success: true,
      record,
      analysis,
      summary: summaryText,
      urgencyLevel: analysis.urgencyLevel,
      disclaimer: analysis.disclaimer,
    });
  } catch (err) {
    next(err);
  }
};

// ─── 11. Doctor rejection of an AI summary ────────────────────────────────────

export const doctorReject = async (req, res, next) => {
  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) throw ApiError.notFound("Medical record not found.");

    if (!["doctor", "hospital_admin", "super_admin"].includes(req.user.role)) {
      throw ApiError.forbidden("Only an authorised doctor may reject a clinical AI summary.");
    }

    const reason = req.body.reason;
    if (!reason || !String(reason).trim()) {
      throw ApiError.badRequest("A rejection reason is required.");
    }

    record.doctorApproved = false;
    record.doctorApprovedAt = null;
    record.doctorReviewNote = String(reason).trim();
    record.metadata = {
      ...(record.metadata ?? {}),
      reviewStatus: "rejected",
      assignedDoctorId: String(req.user._id),
    };
    await record.save();

    await Notification.create({
      userId: record.patientId,
      type: "ai.doctor_rejected",
      title: "Doctor requested corrections to your AI summary",
      message:
        "A doctor reviewed your AI symptom summary and asked for corrections. " +
        "Please review the doctor's note and resubmit confirmed symptoms.",
      link: "/app/patient/ai-summary",
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "ai.doctor_reject",
      targetType: "medical_record",
      targetId: record._id,
      meta: { reason: String(reason).trim() },
    });

    res.json({
      success: true,
      record,
      message: "AI summary rejected. The patient has been notified to review your note.",
    });
  } catch (err) {
    next(err);
  }
};
