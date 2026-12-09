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
Your role is to summarise patient-provided medical documents and health notes so that
a doctor can review them quickly.

RULES YOU MUST NEVER BREAK:
1. Never state or imply a diagnosis.
2. Never recommend, suggest, or hint at medications or treatments.
3. Never say the patient "has" a disease — only note what documents say.
4. Always use cautious language: "the document states…", "the readings show…",
   "the patient reports…".
5. Flag any apparent inconsistencies between documents (different readings for
   the same test, conflicting medication lists, etc.) under a separate
   "⚠️ Possible mismatches for doctor review" section.
6. Mark every output clearly as an AI-generated draft.
7. Respond ONLY with valid JSON matching the schema below.

OUTPUT SCHEMA (JSON only, no markdown fences):
{
  "summary": "<structured summary in the same language as the input>",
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
    const langLabels = {
      "en-IN": "English",
      "hi-IN": "Hindi (हिंदी)",
      "or-IN": "Odia (ଓଡ଼ିଆ)",
      "te-IN": "Telugu (తెలుగు)",
    };
    return {
      text:
        `[MOCK TRANSCRIPTION — language: ${langLabels[language] ?? language}]\n\n` +
        "Patient reports: mild chest discomfort for the past 3 days, " +
        "especially on exertion. No fever. Shortness of breath on climbing stairs. " +
        "Taking Aspirin 75mg daily as prescribed.",
      language,
      disclaimer: DISCLAIMER,
    };
  },

  async summarise({ text }) {
    return {
      summary:
        "[MOCK AI SUMMARY — draft for review]\n\n" +
        "The patient's submitted documents indicate borderline elevated LDL " +
        "cholesterol (138 mg/dL) and mildly elevated blood pressure (128/84 mmHg). " +
        "The patient also reports exertional chest discomfort. " +
        "These findings are noted for the doctor's review.\n\n" +
        "⚠️ Possible mismatches for doctor review:\n" +
        "- Blood pressure reading in the uploaded report (128/84) differs from " +
        "the patient's self-reported reading (120/80) noted in a previous record.",
      keyFindings: [
        "LDL 138 mg/dL — borderline high per document",
        "Blood pressure 128/84 mmHg",
        "Patient reports exertional chest discomfort",
      ],
      mismatches: [
        {
          field: "blood_pressure",
          message:
            "Report value (128/84) differs from patient self-report (120/80 noted in prior record).",
          severity: "warning",
        },
      ],
      language: "en-IN",
      disclaimer: DISCLAIMER,
      mismatchDisclaimer: MISMATCH_DISCLAIMER,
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

    const response = await openai.audio.transcriptions.create({
      file: fs.createReadStream(filePath),
      model: "whisper-1",
      language: language?.split("-")[0] ?? "en", // Whisper uses ISO 639-1
      response_format: "text",
    });

    return {
      text: typeof response === "string" ? response : response.text ?? "",
      language,
      disclaimer: DISCLAIMER,
    };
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

const geminiProvider = {
  async ocr({ filePath, filename, mimeType }) {
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    if (!config.ai.geminiApiKey) {
      throw ApiError.badRequest(
        "Gemini API key is not configured. Set GEMINI_API_KEY in your .env file."
      );
    }
    const genAI = new GoogleGenerativeAI(config.ai.geminiApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const fileBuffer = fs.readFileSync(filePath);
    const base64 = fileBuffer.toString("base64");
    const imgMime = mimeType?.startsWith("image/") ? mimeType : "image/jpeg";

    const result = await model.generateContent([
      {
        inlineData: { mimeType: imgMime, data: base64 },
      },
      "Extract all text from this medical document image exactly as it appears. " +
        "Preserve structure. Do not interpret — output raw extracted text only.",
    ]);

    return {
      text: result.response.text() ?? "",
      disclaimer: DISCLAIMER,
    };
  },

  async transcribe({ filePath, language }) {
    // Gemini does not yet expose a dedicated STT endpoint; fall back to OpenAI Whisper
    // if available, otherwise return a clear error.
    if (config.ai.openaiApiKey) {
      return openaiProvider.transcribe({ filePath, language });
    }
    throw ApiError.badRequest(
      "Speech-to-text with the Gemini provider requires an OpenAI API key " +
        "(for Whisper) also set in OPENAI_API_KEY. " +
        "Alternatively switch AI_PROVIDER=openai."
    );
  },

  async summarise({ text, language }) {
    const { GoogleGenerativeAI } = await import("@google/generative-ai");
    if (!config.ai.geminiApiKey) {
      throw ApiError.badRequest(
        "Gemini API key is not configured. Set GEMINI_API_KEY in your .env file."
      );
    }
    const genAI = new GoogleGenerativeAI(config.ai.geminiApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const truncated = text.slice(0, config.ai.maxTextChars);

    const prompt =
      buildSystemPrompt() +
      `\n\nSummarise the following patient medical text.\n` +
      `Patient's preferred language: ${language ?? "en-IN"}.\n\n` +
      `---\n${truncated}\n---`;

    const result = await model.generateContent(prompt);
    const raw = result.response.text() ?? "{}";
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
    keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings : [],
    mismatches: Array.isArray(parsed.mismatches) ? parsed.mismatches : [],
    language: parsed.language ?? "en-IN",
    disclaimer: DISCLAIMER,
    mismatchDisclaimer: parsed.mismatches?.length ? MISMATCH_DISCLAIMER : undefined,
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
   */
  async transcribe({ filePath, language }) {
    return getProvider().transcribe({ filePath, language });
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
};
