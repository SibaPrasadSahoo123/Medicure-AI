export interface AiMismatch {
  field: string;
  message: string;
  severity: "info" | "warning" | "critical";
}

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

  createdAt?: string;
  updatedAt?: string;
}

export interface AiSummariseResult {
  success: boolean;
  record: MedicalRecord;
  summary: string;
  keyFindings: string[];
  mismatches: AiMismatch[];
  disclaimer: string;
  mismatchDisclaimer?: string;
}
