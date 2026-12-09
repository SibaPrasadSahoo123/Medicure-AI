import mongoose from "mongoose";

/**
 * MedicalRecord stores every document and AI artefact for a patient.
 *
 * AI workflow fields:
 *   extractedText    — raw OCR / transcription output (before patient review)
 *   aiSummary        — LLM-generated draft summary (always labelled as AI)
 *   aiMismatches     — list of discrepancies the AI flagged for human review
 *   isAiGenerated    — true for summaries / transcriptions produced by the AI module
 *   patientCorrected — patient's edited version of the AI summary
 *   approvedByPatient — patient explicitly confirmed the (possibly corrected) summary
 *   patientApprovedAt
 *   doctorReviewNote — doctor's clinical note added when reviewing the AI summary
 *   doctorApproved   — doctor confirmed the AI summary is acceptable for clinical use
 *   doctorApprovedAt
 *   doctorApprovedBy — ref to the doctor user who reviewed
 */
const medicalRecordSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },

    // Document classification
    type: {
      type: String,
      enum: [
        "report",
        "prescription",
        "health_reading",
        "voice_note",
        "ai_summary",
        "photo",
      ],
      required: true,
    },
    title: { type: String, trim: true },

    // Uploaded file
    fileUrl: { type: String },
    fileType: { type: String },
    fileSize: { type: Number },
    mimeType: { type: String },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    // AI outputs
    extractedText: { type: String },        // raw OCR / STT text
    aiSummary: { type: String },             // LLM draft summary
    aiMismatches: [                          // discrepancies flagged for review
      {
        field: { type: String },             // e.g. "blood_pressure"
        message: { type: String },
        severity: { type: String, enum: ["info", "warning", "critical"] },
      },
    ],
    isAiGenerated: { type: Boolean, default: false },
    sourceLanguage: { type: String },        // BCP-47 code used for STT/OCR

    // Patient review step (required before doctor sees the AI output)
    patientCorrected: { type: String },      // patient's edited text (optional)
    approvedByPatient: { type: Boolean, default: false },
    patientApprovedAt: { type: Date },

    // Doctor approval step (required before AI summary enters the clinical record)
    doctorReviewNote: { type: String },
    doctorApproved: { type: Boolean, default: false },
    doctorApprovedAt: { type: Date },
    doctorApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

medicalRecordSchema.index({ patientId: 1, type: 1, createdAt: -1 });

export const MedicalRecord = mongoose.model("MedicalRecord", medicalRecordSchema);
