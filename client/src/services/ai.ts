import { api } from "./api";
import type { MedicalRecord } from "@/types/ai";
import type { ListResponse } from "@/types";

export const aiApi = {
  /** List supported STT/OCR languages from the server. */
  languages: () =>
    api.get<{ success: boolean; languages: { code: string; label: string }[] }>(
      "/ai/languages"
    ).then(r => r.data),

  /** Summarise free text or a stored record. */
  summarise: (payload: { text?: string; language: string; title?: string }) =>
    api.post<{
      success: boolean;
      record: MedicalRecord;
      summary: string;
      keyFindings: string[];
      mismatches: { field: string; message: string; severity: string }[];
      disclaimer: string;
      mismatchDisclaimer?: string;
    }>("/ai/summarise", payload).then(r => r.data),

  /** Summarise a stored record by id. */
  summariseRecord: (id: string, language: string) =>
    api.post<{
      success: boolean;
      record: MedicalRecord;
      summary: string;
      keyFindings: string[];
      mismatches: { field: string; message: string; severity: string }[];
      disclaimer: string;
      mismatchDisclaimer?: string;
    }>(`/ai/summarise/${id}`, { language }).then(r => r.data),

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
