export interface AiMismatch {
  field: string;
  message: string;
  severity: "info" | "warning" | "critical";
}

/** Structured symptom-analysis sections produced by the offline summariser. */
export interface AiSummarySections {
  chiefComplaint: string;
  reportedSymptoms: string[];
  duration: string;
  severity: string;
  relevantHistory: string[];
  observations: string[];
  informationNeeded: string[];
  nextSteps: string[];
}

/** Validated structured output of the Gemini symptom-analysis engine. */
export interface GeminiSymptom {
  name: string;
  description: string;
  duration: string | null;
  severity: string | null;
}

export interface GeminiAnalysis {
  chiefComplaint: string;
  symptoms: GeminiSymptom[];
  symptomDuration: string;
  reportedMedicalHistory: string[];
  reportedMedications: string[];
  relevantObservations: string[];
  missingInformation: string[];
  possibleClinicalConsiderations: string[];
  doctorQuestions: string[];
  warningSigns: string[];
  recommendedNextSteps: string[];
  urgencyLevel: "routine" | "prompt_review" | "emergency";
  confidenceAndLimitations: string;
  disclaimer: string;
}

export type AiReviewStatus = "pending_review" | "under_review" | "approved" | "rejected";

export interface MedicalRecord {
  _id: string;
  patientId: string;
  type: string;
  title?: string;
  fileUrl?: string;
  mimeType?: string;
  extractedText?: string;
  aiSummary?: string;
  aiMismatches?: AiMismatch[];
  keyFindings?: string[];
  isAiGenerated: boolean;
  sourceLanguage?: string;

  patientCorrected?: string;
  approvedByPatient: boolean;
  patientApprovedAt?: string;

  doctorReviewNote?: string;
  doctorApproved: boolean;
  doctorApprovedAt?: string;
  doctorApprovedBy?: { _id: string; name: string } | string;

  metadata?: {
    sections?: AiSummarySections;
    geminiAnalysis?: GeminiAnalysis;
    geminiModel?: string;
    reviewStatus?: AiReviewStatus;
    assignedDoctorId?: string;
  };

  createdAt?: string;
  updatedAt?: string;
}

export interface AiSummariseResult {
  success: boolean;
  record: MedicalRecord;
  summary: string;
  sections?: AiSummarySections;
  keyFindings: string[];
  mismatches: AiMismatch[];
  disclaimer: string;
  mismatchDisclaimer?: string;
}

export interface AiAnalyzeResult {
  success: boolean;
  record: MedicalRecord;
  analysis: GeminiAnalysis | null;
  summary: string;
  urgencyLevel?: GeminiAnalysis["urgencyLevel"] | null;
  disclaimer?: string;
  deduplicated?: boolean;
}
