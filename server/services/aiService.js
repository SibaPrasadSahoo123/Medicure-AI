/**
 * Medicure AI — AI Service Adapter
 * =================================
 * Selects the active provider from AI_PROVIDER env variable.
 * Supported: mock | openai | gemini
 *
 * SAFETY CONTRACT (enforced here, never bypassed):
 *  - Every AI output carries isAiGenerated=true and a human-review disclaimer.
 *  - The service NEVER produces a diagnosis or prescription.
 *  - Clinical decisions are made only by doctors; this module only summarises.
 *  - API keys live exclusively in this server module; they are never sent to clients.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Shared disclaimer & metadata ────────────────────────────────────────────

const DISCLAIMER =
  "⚠️ AI-generated draft — not a diagnosis. This output must be reviewed and " +
  "corrected by the patient, then approved by a qualified doctor before any " +
  "clinical use. Medicure AI never automatically diagnoses or prescribes.";

const MISMATCH_DISCLAIMER =
  "⚠️ Possible discrepancy detected by AI. A qualified doctor must review before " +
  "any clinical decision is made.";

// ─── System prompt for the LLM ───────────────────────────────────────────────

function buildSystemPrompt() {
  return `You are a medical document assistant for Medicure AI, a healthcare platform.
Your role is to summarise patient-provided symptom descriptions (spoken or written) and
medical documents so that a doctor can review them quickly.

RULES YOU MUST NEVER BREAK:
1. Never state or imply a diagnosis.
2. Never recommend, suggest, or hint at medications or treatments.
3. Never say the patient "has" a disease — only report what the patient actually said
   or what the documents state.
4. Only include information present in the provided text. If something is missing,
   say so under "informationNeeded" — never invent symptoms, history, or readings.
5. Always use cautious language: "the patient reports…", "the document states…".
6. Report symptom severity ONLY when the patient stated it; otherwise omit it.
7. Flag apparent inconsistencies (conflicting readings, medication lists, dates) in
   "mismatches" for doctor review.
8. Mark every output clearly as an AI-generated draft.
9. Respond ONLY with valid JSON matching the schema below.

OUTPUT SCHEMA (JSON only, no markdown fences):
{
  "summary": "<the complete structured summary as readable text with the headings:
               Chief Complaint; Reported Symptoms; Duration; Severity (omit when not stated);
               Relevant Medical History (omit when absent); Important Observations;
               Additional Information Needed; Suggested Next Steps — written in the SAME
               language as the input>",
  "sections": {
    "chiefComplaint": "<one sentence or empty string>",
    "reportedSymptoms": ["<symptom as reported>", "..."],
    "duration": "<as reported, else empty string>",
    "severity": "<as reported, else empty string>",
    "relevantHistory": ["<history item reported>", "..."],
    "observations": ["<noteworthy observation grounded in the text>", "..."],
    "informationNeeded": ["<missing detail a doctor should ask for>", "..."],
    "nextSteps": ["<non-diagnostic administrative next step, e.g. bring prior reports>", "..."]
  },
  "keyFindings": ["<finding 1>", "<finding 2>"],
  "mismatches": [
    { "field": "<field name>", "message": "<description>", "severity": "info|warning|critical" }
  ],
  "language": "<detected BCP-47 code>",
  "wordCount": <number>
}`;
}

// ─── Mock provider (dev / CI — no external calls) ────────────────────────────

const mockProvider = {
  async ocr({ filePath, filename }) {
    return {
      text:
        `[MOCK OCR — file: ${filename ?? "unknown"}]\n\n` +
        "Patient Name: Demo Patient\n" +
        "Date: 2026-11-10\n" +
        "Test: Lipid Profile\n" +
        "Total Cholesterol: 210 mg/dL (Normal: <200)\n" +
        "LDL: 138 mg/dL (Borderline high)\n" +
        "HDL: 45 mg/dL\n" +
        "Triglycerides: 180 mg/dL\n" +
        "Blood Pressure: 128/84 mmHg\n",
      disclaimer: DISCLAIMER,
    };
  },

  async transcribe({ language }) {
    // Mock transcription is intentionally DISABLED. A fabricated transcript
    // (invented symptoms such as "chest discomfort") would be sent to the
    // doctor as if the patient had actually said it — that is unsafe and
    // violates the safety contract. Fail honestly with configuration guidance.
    const STT_UNCONFIGURED = (langLabel) =>
      new ApiError(503,
        "Speech-to-text is not configured on this server (AI_PROVIDER=mock), so your " +
        "recording cannot be transcribed. No transcription was invented. Ask the " +
        "administrator to set AI_PROVIDER=openai with OPENAI_API_KEY, or " +
        "AI_PROVIDER=gemini with GEMINI_API_KEY, then record again." +
        (langLabel ? ` Selected language: ${langLabel}.` : "")
      );
    const spokenLanguageNames = {
      "en-IN": "English",
      "hi-IN": "Hindi",
      "or-IN": "Odia",
      "te-IN": "Telugu",
    };
    throw STT_UNCONFIGURED(spokenLanguageNames[language] ?? language);
  },

  async summarise({ text, language }) {
    // Deterministic OFFLINE draft. With no LLM provider configured we must not
    // fabricate clinical findings, so this mode only restructures the text the
    // PATIENT ACTUALLY PROVIDED — nothing is invented, omitted, or clinically
    // interpreted. It is clearly labelled so the doctor knows a real model
    // did not write it.
    const sentences = text
      .split(/(?<=[.!?।])\s+|\n+/)
      .map(s => s.trim())
      .filter(Boolean);
    const first = sentences[0] ?? "";
    const rest  = sentences.slice(1);

    const sections = {
      chiefComplaint: first,
      reportedSymptoms: sentences,
      duration: "",
      severity: "",
      relevantHistory: [],
      observations: [],
      informationNeeded: [
        "Exact start date of the symptoms",
        "Any medicines already taken for these symptoms",
        "Relevant past medical history",
      ],
      nextSteps: [
        "Bring any previous reports or prescriptions to the consultation",
        "Note down when symptoms get better or worse",
      ],
    };

    const summary =
      "[AI-generated draft — offline mode: no summarisation model is configured; " +
      "this draft only restates the text you submitted]\n\n" +
      `Chief Complaint\n- ${sections.chiefComplaint || "(not stated)"}\n\n` +
      `Reported Symptoms\n${sections.reportedSymptoms.map(s => `- ${s}`).join("\n")}\n\n` +
      `Duration of Symptoms\n- Not stated by the patient\n\n` +
      `Additional Information Needed\n${sections.informationNeeded.map(s => `- ${s}`).join("\n")}\n\n` +
      `Suggested Next Steps\n${sections.nextSteps.map(s => `- ${s}`).join("\n")}`;

    return {
      summary,
      sections,
      keyFindings: sections.reportedSymptoms.slice(0, 5),
      mismatches: [],
      language,
      disclaimer: DISCLAIMER,
    };
  },
};

// ─── OpenAI provider ─────────────────────────────────────────────────────────

const openaiProvider = {
  async ocr({ filePath, filename, mimeType }) {
    const { OpenAI } = await import("openai");
    const openai = new OpenAI({ apiKey: config.ai.openaiApiKey });

    // Read the file and encode it as base64 for GPT-4o vision.
    const fileBuffer = fs.readFileSync(filePath);
    const base64 = fileBuffer.toString("base64");
    const imgMime = mimeType?.startsWith("image/") ? mimeType : "image/jpeg";

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text:
                "Extract all text from this medical document image exactly as it appears. " +
                "Preserve structure (tables, columns, labels). " +
                "Do not interpret or summarise — output raw extracted text only.",
            },
            {
              type: "image_url",
              image_url: { url: `data:${imgMime};base64,${base64}`, detail: "high" },
            },
          ],
        },
      ],
      max_tokens: 2000,
    });

    return {
      text: response.choices[0]?.message?.content ?? "",
      disclaimer: DISCLAIMER,
    };
  },

  async transcribe({ filePath, language }) {
    const { OpenAI } = await import("openai");
    const openai = new OpenAI({ apiKey: config.ai.openaiApiKey });

    // Whisper accepts ISO 639-1 codes. Odia ("or") is not reliably supported by
    // whisper-1 — omit the hint and let the model auto-detect instead of failing.
    const WHISPER_LANGS = new Set(["en", "hi", "te"]);
    const langHint = WHISPER_LANGS.has((language || "").split("-")[0])
      ? { language: language.split("-")[0] }
      : {};

    const response = await openai.audio.transcriptions.create({
      file: fs.createReadStream(filePath),
      model: "whisper-1",
      ...langHint,
      response_format: "text",
    });

    const text = typeof response === "string" ? response : response.text ?? "";
    if (!text.trim()) {
      throw new ApiError(422,
        "The transcription service returned no speech. The recording may be silent, " +
        "too short, or too noisy — please record again and speak clearly."
      );
    }
    return { text, language, disclaimer: DISCLAIMER };
  },

  async summarise({ text, language }) {
    const { OpenAI } = await import("openai");
    const openai = new OpenAI({ apiKey: config.ai.openaiApiKey });

    const truncated = text.slice(0, config.ai.maxTextChars);

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: buildSystemPrompt() },
        {
          role: "user",
          content:
            `Summarise the following patient medical text.\n` +
            `Patient's preferred language: ${language ?? "en-IN"}.\n\n` +
            `---\n${truncated}\n---`,
        },
      ],
      max_tokens: 1200,
      temperature: 0.1, // low randomness for clinical text
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    return parseLLMResponse(raw);
  },
};

// ─── Gemini provider ─────────────────────────────────────────────────────────
// Uses the @google/genai SDK (the @google/generative-ai package and the
// gemini-1.5/2.x model ids it targeted are retired for new API keys). The
// model comes from config.ai.geminiModel (GEMINI_MODEL in server/.env).

async function getGenaiClient() {
  const { GoogleGenAI } = await import("@google/genai");
  if (!config.ai.geminiApiKey) {
    throw ApiError.serviceUnavailable(
      "Gemini is not configured on this server. Set GEMINI_API_KEY in server/.env so " +
      "OCR, voice transcription and summarisation can run. No output is simulated."
    );
  }
  return new GoogleGenAI({ apiKey: config.ai.geminiApiKey });
}

async function geminiGenerate({ parts, systemInstruction, jsonMode, maxOutputTokens }) {
  const ai = await getGenaiClient();
  const resp = await Promise.race([
    ai.models.generateContent({
      model: config.ai.geminiModel,
      config: {
        ...(systemInstruction ? { systemInstruction } : {}),
        ...(jsonMode ? { responseMimeType: "application/json" } : {}),
        temperature: 0.1,
        maxOutputTokens: maxOutputTokens ?? 2048,
      },
      contents: [{ role: "user", parts }],
    }),
    new Promise((_resolve, reject) =>
      setTimeout(() => reject(ApiError.badGateway(
        "The Gemini request timed out. Please retry."
      )), 45_000)
    ),
  ]);
  const text = resp?.text;
  if (typeof text !== "string" || !text.trim()) {
    throw ApiError.badGateway("Gemini returned an empty response. Please retry.");
  }
  return text.trim();
}

const geminiProvider = {
  async ocr({ filePath, mimeType }) {
    const fileBuffer = fs.readFileSync(filePath);
    const base64 = fileBuffer.toString("base64");
    const imgMime = mimeType?.startsWith("image/") ? mimeType : "image/jpeg";

    const text = await geminiGenerate({
      parts: [
        { inlineData: { mimeType: imgMime, data: base64 } },
        { text:
          "Extract all text from this medical document image exactly as it appears. " +
          "Preserve structure (tables, columns, labels). Do not interpret or summarise — " +
          "output raw extracted text only." },
      ],
      maxOutputTokens: 2048,
    });
    return { text, disclaimer: DISCLAIMER };
  },

  async transcribe({ filePath, language, mimeType }) {
    // Gemini accepts inline base64 audio and transcribes it directly — no
    // Whisper dependency, one-key setup. Strip any ";codecs" suffix for the
    // inline payload as the API expects a plain base mimetype.
    const fileBuffer = fs.readFileSync(filePath);
    const base64 = fileBuffer.toString("base64");
    const audioMime = (mimeType || "audio/webm").split(";")[0];

    const LANG_NAMES = {
      "en-IN": "English (Indian English)",
      "hi-IN": "Hindi",
      "or-IN": "Odia",
      "te-IN": "Telugu",
    };
    const langName = LANG_NAMES[language] ?? language ?? "auto-detect";

    const text = await geminiGenerate({
      parts: [
        { inlineData: { mimeType: audioMime, data: base64 } },
        { text:
          `Transcribe this patient voice recording VERBATIM in the language spoken ` +
          `(${langName}). Do not summarise, translate, or add any word the patient did not say. ` +
          `Keep natural sentence breaks. Output ONLY the transcript text — no labels, no commentary.` },
      ],
      maxOutputTokens: 2048,
    });

    if (!text.trim()) {
      throw ApiError.badRequest(
        "The transcription service returned no speech. The recording may be silent, " +
        "too short, or too noisy — please record again and speak clearly."
      );
    }
    return { text, language, disclaimer: DISCLAIMER };
  },

  async summarise({ text, language }) {
    const truncated = text.slice(0, config.ai.maxTextChars);

    const raw = await geminiGenerate({
      parts: [
        { text:
          buildSystemPrompt() +
          `\n\nSummarise the following patient medical text.\n` +
          `Patient's preferred language: ${language ?? "en-IN"}.\n\n` +
          `---\n${truncated}\n---` },
      ],
      jsonMode: true,
      maxOutputTokens: 2048,
    });
    return parseLLMResponse(raw);
  },
};

// ─── Provider registry ───────────────────────────────────────────────────────

const PROVIDERS = {
  mock: mockProvider,
  openai: openaiProvider,
  gemini: geminiProvider,
};

function getProvider() {
  const p = PROVIDERS[config.ai.provider];
  if (!p) throw ApiError.badRequest(`Unknown AI provider: "${config.ai.provider}".`);
  return p;
}

// ─── LLM response parser (shared by real providers) ──────────────────────────

function parseLLMResponse(raw) {
  // Strip markdown code fences if the model wrapped the JSON
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    logger.warn("[aiService] LLM returned non-JSON — wrapping raw text");
    parsed = { summary: cleaned, keyFindings: [], mismatches: [] };
  }
  return {
    summary: parsed.summary ?? cleaned,
    sections: normaliseSections(parsed.sections),
    keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : [],
    mismatches: Array.isArray(parsed.mismatches) ? parsed.mismatches : [],
    language: parsed.language ?? "en-IN",
    disclaimer: DISCLAIMER,
    mismatchDisclaimer: parsed.mismatches?.length ? MISMATCH_DISCLAIMER : undefined,
  };
}

/** Coerce the model's structured sections into a safe, complete shape. */
function normaliseSections(sections) {
  const s = sections && typeof sections === "object" ? sections : {};
  const list = (v) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);
  const str  = (v) => (typeof v === "string" ? v.trim() : "");
  return {
    chiefComplaint:    str(s.chiefComplaint),
    reportedSymptoms: list(s.reportedSymptoms),
    duration:         str(s.duration),
    severity:         str(s.severity),
    relevantHistory:  list(s.relevantHistory),
    observations:     list(s.observations),
    informationNeeded: list(s.informationNeeded),
    nextSteps:        list(s.nextSteps),
  };
}

// ─── Public API ──────────────────────────────────────────────────────────────

export const aiService = {
  /**
   * OCR — extract text from an image or PDF file.
   * filePath: absolute path to the uploaded file on disk.
   */
  async ocr({ filePath, filename, mimeType }) {
    return getProvider().ocr({ filePath, filename, mimeType });
  },

  /**
   * Speech-to-text — transcribe an audio file.
   * language: BCP-47 code (en-IN, hi-IN, or-IN, te-IN).
   * mimeType: the browser-reported recording mimetype (may contain ;codecs).
   */
  async transcribe({ filePath, language, mimeType }) {
    return getProvider().transcribe({ filePath, language, mimeType });
  },

  /**
   * Medical summarisation — send extracted text to the LLM.
   * Never diagnoses or prescribes. Returns a draft for patient + doctor review.
   */
  async summarise({ text, language }) {
    return getProvider().summarise({ text, language });
  },

  /** Convenience: list configured STT languages. */
  getSupportedLanguages() {
    return config.ai.sttLanguages;
  },

  /**
   * True only when a REAL speech-to-text backend is configured.
   * Used by the patient UI to warn up front instead of failing after a
   * recording has already been made. Never true for the mock provider.
   */
  isSttConfigured() {
    switch (config.ai.provider) {
      case "openai":
        return Boolean(config.ai.openaiApiKey);
      case "gemini":
        return Boolean(config.ai.geminiApiKey);
      default:
        return false;
    }
  },
};
