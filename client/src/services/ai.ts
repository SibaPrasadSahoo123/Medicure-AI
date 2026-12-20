import { api } from "./api";
import type { AiAnalyzeResult, AiSummariseResult, MedicalRecord } from "@/types/ai";
import type { ListResponse } from "@/types";

export const aiApi = {
  /** List supported STT/OCR languages + provider capability flags. */
  languages: () =>
    api.get<{
      success: boolean;
      languages: { code: string; label: string }[];
      sttConfigured: boolean;
      geminiConfigured: boolean;
      geminiModel: string;
    }>("/ai/languages").then(r => r.data),

  /** Submit patient-CONFIRMED symptoms for structured Gemini analysis. */
  analyzeSymptoms: (payload: {
    symptoms: string;
    language: string;
    patientId?: string;
    title?: string;
    sourceRecordId?: string;
  }) =>
    api.post<AiAnalyzeResult>("/ai/analyze-symptoms", payload, { timeout: 90000 }).then(r => r.data),

  /** Doctor rejects an AI clinical summary with a mandatory reason. */
  doctorReject: (id: string, reason: string) =>
    api.patch<{ success: boolean; record: MedicalRecord; message: string }>(
      `/ai/doctor-reject/${id}`,
      { reason }
    ).then(r => r.data),

  /** Summarise free text or a stored record. */
  summarise: (payload: { text?: string; language: string; title?: string }) =>
    api.post<AiSummariseResult>("/ai/summarise", payload).then(r => r.data),

  /** Summarise a stored record by id — optionally with the patient-CONFIRMED
   *  transcription text, which takes precedence over raw STT output. */
  summariseRecord: (id: string, language: string, confirmedText?: string) =>
    api.post<AiSummariseResult>(`/ai/summarise/${id}`, {
      language,
      ...(confirmedText?.trim() ? { text: confirmedText.trim() } : {}),
    }).then(r => r.data),
  /** Upload a document image/PDF for OCR. */
  uploadOcr: (file: File, language: string, title?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("language", language);
    if (title) fd.append("title", title);
    return api.post<{
      success: boolean;
      record: MedicalRecord;
      extractedText: string;
      disclaimer: string;
    }>("/ai/upload-ocr", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then(r => r.data);
  },

  /** Upload an audio file for speech-to-text. */
  uploadAudio: (file: File, language: string, title?: string) => {
    const fd = new FormData();
    fd.append("audio", file);
    fd.append("language", language);
    if (title) fd.append("title", title);
    return api.post<{
      success: boolean;
      record: MedicalRecord;
      transcribedText: string;
      language: string;
      disclaimer: string;
    }>("/ai/upload-audio", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then(r => r.data);
  },

  /** Patient reviews and approves (with optional correction). */
  patientApprove: (id: string, correctedText?: string) =>
    api.patch<{ success: boolean; record: MedicalRecord; message: string }>(
      `/ai/patient-approve/${id}`,
      { correctedText }
    ).then(r => r.data),

  /** Doctor reviews and clinically approves. */
  doctorApprove: (id: string, reviewNote: string) =>
    api.patch<{ success: boolean; record: MedicalRecord; message: string }>(
      `/ai/doctor-approve/${id}`,
      { reviewNote }
    ).then(r => r.data),

  /** List AI-generated records. */
  listRecords: (params?: Record<string, unknown>) =>
    api.get<ListResponse<MedicalRecord>>("/ai/records", { params }).then(r => r.data),

  /** Get a single AI record. */
  getRecord: (id: string) =>
    api.get<{ success: boolean; record: MedicalRecord }>(`/ai/records/${id}`).then(r => r.data),

  /** List records with unreviewed mismatches. */
  listMismatches: (params?: Record<string, unknown>) =>
    api.get<ListResponse<MedicalRecord>>("/ai/mismatches", { params }).then(r => r.data),
};
