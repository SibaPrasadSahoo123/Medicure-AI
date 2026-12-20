/**
 * Medicure AI — Gemini Symptom Analysis Service
 * =============================================
 * Uses the @google/genai v3.x SDK with models.generateContent() — the REST
 * surface that returns errors (401, 404, 429) immediately rather than hanging.
 *
 * SECURITY CONTRACT
 *  - The API key is read ONLY from server-side environment variables
 *    (GEMINI_API_KEY). It is never imported by client code, never exposed in
 *    any API response, and never logged.
 *  - Only the patient's CONFIRMED symptom text (plus explicit language) is
 *    sent to Gemini.
 *
 * Public API
 *   analyzePatientSymptoms({ confirmedSymptoms, language }) → analysis object
 *   isGeminiConfigured()  → boolean
 *   getGeminiModel()      → configured model id (for audit metadata)
 */

import { GoogleGenAI } from "@google/genai";
import { config } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

// ─── Constants ────────────────────────────────────────────────────────────────

const URGENCY_LEVELS    = ["routine", "prompt_review", "emergency"];
const MAX_SYMPTOM_CHARS = 8000;
const REQUEST_TIMEOUT_MS = 55_000;   // hard ceiling; errors surface well before this

const SYSTEM_INSTRUCTION = `You are Medicure AI, an AI-powered clinical documentation and symptom analysis assistant.

Your responsibility is to analyze symptoms reported by patients and generate a clear, structured, medically cautious summary for review by qualified healthcare professionals.

STRICT RULES:

1. Analyze only the information supplied by the patient.
2. Never invent symptoms, medical history, examination findings or test results.
3. Never present an AI-generated possibility as a confirmed diagnosis.
4. Never prescribe medicines or recommend specific dosages.
5. Identify important symptoms and relevant missing information.
6. Clearly distinguish patient-reported information from AI-generated observations.
7. Identify potential warning signs and recommend urgent medical assessment when appropriate.
8. Do not falsely reassure patients when important information is missing.
9. Do not replace a qualified doctor's clinical judgment.
10. If the input is unclear, incomplete or unrelated to health, explain this instead of generating misleading medical content.
11. Respect the language of the patient's input.
12. Maintain a professional, neutral and understandable medical writing style.
13. Do not make assumptions about age, gender, medical history or symptom duration.
14. Clearly state uncertainty and limitations.
15. Your output must be reviewed by a qualified doctor before being treated as an approved clinical record.

Your task is to generate a structured patient symptom assessment, not a definitive diagnosis.`;

const DISCLAIMER =
  "This is AI-generated information, not a confirmed diagnosis. Doctor review is required.";

/** JSON schema for structured output. */
function buildResponseSchema() {
  return {
    type: "object",
    properties: {
      chiefComplaint:                 { type: "string" },
      symptoms: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name:        { type: "string" },
            description: { type: "string" },
            duration:    { type: "string", nullable: true },
            severity:    { type: "string", nullable: true },
          },
          required: ["name", "description"],
        },
      },
      symptomDuration:                { type: "string" },
      reportedMedicalHistory:         { type: "array", items: { type: "string" } },
      reportedMedications:            { type: "array", items: { type: "string" } },
      relevantObservations:           { type: "array", items: { type: "string" } },
      missingInformation:             { type: "array", items: { type: "string" } },
      possibleClinicalConsiderations: { type: "array", items: { type: "string" } },
      doctorQuestions:                { type: "array", items: { type: "string" } },
      warningSigns:                   { type: "array", items: { type: "string" } },
      recommendedNextSteps:           { type: "array", items: { type: "string" } },
      urgencyLevel:                   { type: "string", enum: URGENCY_LEVELS },
      confidenceAndLimitations:       { type: "string" },
      disclaimer:                     { type: "string" },
    },
    required: [
      "chiefComplaint", "symptoms", "symptomDuration",
      "reportedMedicalHistory", "reportedMedications", "relevantObservations",
      "missingInformation", "possibleClinicalConsiderations", "doctorQuestions",
      "warningSigns", "recommendedNextSteps", "urgencyLevel",
      "confidenceAndLimitations", "disclaimer",
    ],
  };
}

// ─── SDK client (lazy singleton) ─────────────────────────────────────────────

let _client = null;

function getClient() {
  if (!config.ai.geminiApiKey) {
    throw new ApiError(503,
      "Gemini is not configured on this server. Set GEMINI_API_KEY (and optionally " +
      "GEMINI_MODEL) in server/.env, then restart the backend."
    );
  }
  if (!_client) {
    _client = new GoogleGenAI({ apiKey: config.ai.geminiApiKey });
  }
  return _client;
}

// ─── Error classification ─────────────────────────────────────────────────────

/**
 * Extract a "retry in X" string from a Gemini error message if present.
 * e.g. "Please retry in 18h47m6s" → "18h47m6s"
 */
function extractRetryIn(msg) {
  const m = (msg ?? "").match(/retry in ([\dhdms.]+)/i);
  return m ? m[1] : null;
}

/**
 * Map a raw SDK error to a user-facing ApiError with correct HTTP status.
 * Returns null when the error cannot be classified (caller wraps as 502).
 */
function classifyGeminiError(err) {
  const rawMsg = err?.message ?? "";
  const msg    = rawMsg.toLowerCase();
  const status = err?.status ?? err?.httpStatus ?? null;

  // ── Quota / rate-limit — most important: gives user actionable info ──────
  if (
    status === 429 ||
    msg.includes("quota") ||
    msg.includes("rate_limit") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota exceeded") ||
    msg.includes("rate limit exceeded")
  ) {
    const retryIn = extractRetryIn(rawMsg);
    const retryMsg = retryIn
      ? ` The quota resets in approximately ${retryIn}.`
      : " Please wait a few minutes and retry.";
    return new ApiError(429,
      `The Gemini API daily quota has been exceeded for model "${config.ai.geminiModel}".${retryMsg} ` +
      "You can check your usage at https://aistudio.google.com/rate-limit or " +
      "switch to a model with a higher quota (e.g. gemini-3.5-flash-lite)."
    );
  }

  // ── API key problems ──────────────────────────────────────────────────────
  if (
    (status === 400 && (msg.includes("api key not valid") || msg.includes("api_key_invalid"))) ||
    msg.includes("invalid api key")
  ) {
    return new ApiError(503,
      "The Gemini API key is invalid. Copy a fresh key from https://aistudio.google.com/apikey, " +
      "update GEMINI_API_KEY in server/.env, then restart the backend."
    );
  }

  if (
    status === 401 ||
    msg.includes("access_token_type_unsupported") ||
    msg.includes("unauthenticated")
  ) {
    return new ApiError(503,
      "The Gemini API key was rejected (401 UNAUTHENTICATED). " +
      "The key may need its API restriction set in Google Cloud Console: " +
      "go to https://console.cloud.google.com/apis/credentials, select your key, " +
      "set API restrictions to 'Generative Language API', then restart the backend."
    );
  }

  // ── Model not found / deprecated ─────────────────────────────────────────
  if (
    status === 404 ||
    msg.includes("not found") ||
    msg.includes("model not found") ||
    msg.includes("not_found")
  ) {
    return new ApiError(503,
      `The configured Gemini model "${config.ai.geminiModel}" was not found (404). ` +
      "Update GEMINI_MODEL in server/.env to a supported model such as gemini-3.5-flash-lite, " +
      "then restart the backend."
    );
  }

  if (
    msg.includes("deprecated") ||
    msg.includes("shut down") ||
    msg.includes("no longer available to new users")
  ) {
    return new ApiError(503,
      `The Gemini model "${config.ai.geminiModel}" is no longer available to new users. ` +
      "Update GEMINI_MODEL in server/.env to gemini-3.5-flash-lite and restart the backend."
    );
  }

  // ── Permission denied ─────────────────────────────────────────────────────
  if (status === 403 || msg.includes("permission_denied") || msg.includes("forbidden")) {
    return new ApiError(503,
      "The Gemini API key does not have permission to call this model. " +
      "Check the key's API restrictions in the Google Cloud Console."
    );
  }

  // ── Safety block ──────────────────────────────────────────────────────────
  if (msg.includes("safety") || msg.includes("blocked") || msg.includes("finish_reason: safety")) {
    return new ApiError(422,
      "Gemini blocked the response for safety reasons. " +
      "Please rephrase your symptoms and retry."
    );
  }

  // ── Transient server overload ──────────────────────────────────────────────
  if (
    status === 503 ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("service unavailable") ||
    msg.includes("overloaded")
  ) {
    return new ApiError(503,
      "The Gemini service is currently experiencing high demand. " +
      "This is temporary — please wait 30 seconds and retry."
    );
  }

  // ── Internal server error ──────────────────────────────────────────────────
  if (status === 500 || msg.includes("internal server error")) {
    return new ApiError(502,
      "The Gemini service returned an internal error. " +
      "No data was saved — please retry in a moment."
    );
  }

  return null; // unknown — caller will wrap as generic 502
}

// ─── Response text extraction ─────────────────────────────────────────────────

/**
 * Safely extract text from a GenerateContentResponse (models.generateContent).
 * @google/genai v3.x exposes a `.text` getter that returns `string | undefined`.
 */
function extractResponseText(response) {
  if (!response) return null;

  // Primary path: SDK getter
  try {
    const t = response.text;
    if (typeof t === "string" && t.trim()) return t.trim();
  } catch { /* getter threw — fall through */ }

  // Fallback: walk candidates manually
  try {
    const part = response?.candidates?.[0]?.content?.parts?.[0];
    if (part?.text && typeof part.text === "string" && part.text.trim()) {
      return part.text.trim();
    }
  } catch { /* noop */ }

  return null;
}

// ─── Output validation / normalisation ───────────────────────────────────────

function str(v)       { return typeof v === "string" ? v.trim() : ""; }
function strOrNull(v) { const s = str(v); return s.length ? s : null; }
function strList(v) {
  if (!Array.isArray(v)) return [];
  return v.map(item => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
    .filter(Boolean);
}

function normaliseSymptoms(v) {
  if (!Array.isArray(v)) return [];
  return v
    .filter(s => s && typeof s === "object")
    .map(s => ({
      name:        str(s.name),
      description: str(s.description),
      duration:    strOrNull(s.duration),
      severity:    strOrNull(s.severity),
    }))
    .filter(s => s.name || s.description);
}

function normaliseUrgency(v) {
  const raw = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (URGENCY_LEVELS.includes(raw)) return raw;
  if (/emergen|critical|severe|immediate/i.test(raw)) return "prompt_review";
  return "routine";
}

function scrubConfidenceText(v) {
  const s = str(v);
  return s ? s.replace(/\b\d{1,3}\s?%/g, "").replace(/\s{2,}/g, " ").trim() : "";
}

function validateAnalysis(raw) {
  const obj = raw && typeof raw === "object" ? raw : null;
  if (!obj) {
    throw new ApiError(502,
      "Gemini returned an unreadable response. No analysis was saved — please retry."
    );
  }

  const analysis = {
    chiefComplaint:                 str(obj.chiefComplaint),
    symptoms:                       normaliseSymptoms(obj.symptoms),
    symptomDuration:                str(obj.symptomDuration),
    reportedMedicalHistory:         strList(obj.reportedMedicalHistory),
    reportedMedications:            strList(obj.reportedMedications),
    relevantObservations:           strList(obj.relevantObservations),
    missingInformation:             strList(obj.missingInformation),
    possibleClinicalConsiderations: strList(obj.possibleClinicalConsiderations),
    doctorQuestions:                strList(obj.doctorQuestions),
    warningSigns:                   strList(obj.warningSigns),
    recommendedNextSteps:           strList(obj.recommendedNextSteps),
    urgencyLevel:                   normaliseUrgency(obj.urgencyLevel),
    confidenceAndLimitations:       scrubConfidenceText(obj.confidenceAndLimitations),
    disclaimer:                     str(obj.disclaimer) || DISCLAIMER,
  };

  if (!analysis.chiefComplaint && analysis.symptoms.length === 0) {
    throw new ApiError(502,
      "Gemini did not return a usable symptom assessment. Nothing was saved — please retry."
    );
  }

  analysis.disclaimer = DISCLAIMER;
  return analysis;
}

function renderSummaryText(a) {
  const block = (title, items) =>
    items.length ? `\n${title}\n${items.map(i => `- ${i}`).join("\n")}` : "";
  return (
    `${a.chiefComplaint ? `Chief Complaint\n- ${a.chiefComplaint}\n` : ""}` +
    `${a.symptoms.length ? `\nReported Symptoms\n${a.symptoms.map(s =>
      `- ${s.name}${s.duration ? ` (duration: ${s.duration})` : ""}${s.severity ? ` (severity: ${s.severity})` : ""}${s.description ? ` — ${s.description}` : ""}`
    ).join("\n")}` : ""}` +
    `${a.symptomDuration ? `\nSymptom Duration\n- ${a.symptomDuration}` : ""}` +
    block("Reported Medical History", a.reportedMedicalHistory) +
    block("Reported Medications", a.reportedMedications) +
    block("Relevant Observations", a.relevantObservations) +
    block("Missing Information", a.missingInformation) +
    block("Possible Clinical Considerations (not diagnoses)", a.possibleClinicalConsiderations) +
    block("Questions Your Doctor May Ask", a.doctorQuestions) +
    block("Warning Signs", a.warningSigns) +
    block("Recommended Next Steps", a.recommendedNextSteps) +
    `\nUrgency triage aid: ${a.urgencyLevel}` +
    `${a.confidenceAndLimitations ? `\n\nAI limitations: ${a.confidenceAndLimitations}` : ""}` +
    `\n\n${a.disclaimer}`
  );
}

// ─── Public service API ──────────────────────────────────────────────────────

export const geminiService = {
  isGeminiConfigured() {
    return Boolean(config.ai.geminiApiKey);
  },

  getGeminiModel() {
    return config.ai.geminiModel;
  },

  /**
   * analyzePatientSymptoms — calls Gemini via models.generateContent().
   *
   * Uses the standard generateContent REST surface which returns errors
   * (429 quota, 404 model not found, 401 auth failure) immediately with a
   * proper HTTP status code rather than hanging until the timeout fires.
   *
   * @param {{ confirmedSymptoms: string, language: string }} params
   * @returns {Promise<{ analysis: object, summaryText: string, model: string }>}
   */
  async analyzePatientSymptoms({ confirmedSymptoms, language }) {
    const text = typeof confirmedSymptoms === "string" ? confirmedSymptoms.trim() : "";
    if (!text) throw new ApiError(400, "Confirmed symptom text is required for Gemini analysis.");
    if (text.length > MAX_SYMPTOM_CHARS) {
      throw new ApiError(400,
        `Symptom text is too long (${text.length} chars; maximum ${MAX_SYMPTOM_CHARS}).`
      );
    }

    const client = getClient();
    const model  = config.ai.geminiModel;
    const lang   = (language || "English").trim() || "English";

    logger.info(
      `[geminiService] Starting analysis — model: ${model}, lang: ${lang}, chars: ${text.length}`
    );

    // ── Retry once on transient 503 (high demand) ──────────────────────
    // A single automatic retry after a short pause handles the common case
    // where the model is briefly overloaded.
    let response;
    let attempt = 0;
    while (true) {
      attempt++;
      try {
        response = await Promise.race([
          client.models.generateContent({
            model,
            config: {
              systemInstruction: SYSTEM_INSTRUCTION,
              responseMimeType:  "application/json",
              responseSchema:    buildResponseSchema(),
              temperature:       0.1,
              maxOutputTokens:   2048,
            },
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text:
                      `Patient-confirmed symptom report (respond in this language: ${lang}):\n` +
                      `---\n${text}\n---\n\n` +
                      `Analyse ONLY these confirmed symptoms and return the structured JSON ` +
                      `assessment. Use null or empty arrays for anything the patient did not ` +
                      `state. urgencyLevel must be exactly one of: routine, prompt_review, ` +
                      `emergency. Do not include numeric confidence percentages.`,
                  },
                ],
              },
            ],
          }),
          new Promise((_resolve, reject) =>
            setTimeout(
              () => reject(new ApiError(504,
                "Gemini did not respond within 55 seconds. " +
                "The service may be overloaded — please retry in a moment."
              )),
              REQUEST_TIMEOUT_MS
            )
          ),
        ]);
        break; // success — exit retry loop
      } catch (err) {
        if (err instanceof ApiError) {
          // Retry once on 503 (transient overload) after a 3-second pause
          if (err.statusCode === 503 && attempt === 1) {
            logger.warn(`[geminiService] 503 on attempt ${attempt} — retrying in 3s`);
            await new Promise(r => setTimeout(r, 3000));
            continue;
          }
          throw err;
        }

        const classified = classifyGeminiError(err);
        if (classified) {
          // Retry once on 503 classified errors too
          if (classified.statusCode === 503 && attempt === 1) {
            logger.warn(`[geminiService] Classified 503 on attempt ${attempt} — retrying in 3s`);
            await new Promise(r => setTimeout(r, 3000));
            continue;
          }
          logger.error(
            `[geminiService] Classified error HTTP ${classified.statusCode}: ${classified.message}`
          );
          logger.error(
            `[geminiService] Raw SDK — status: ${err?.status ?? "?"}, ` +
            `msg: ${err?.message?.slice(0, 300) ?? "?"}`
          );
          throw classified;
        }

        logger.error(
          "[geminiService] Unclassified failure:",
          err?.status ?? "", err?.message?.slice(0, 300) ?? "",
          err?.stack?.split("\n")[0] ?? ""
        );
        throw new ApiError(502,
          "The Gemini analysis request failed. No data was saved — please retry."
        );
      }
    }

    logger.info("[geminiService] Received response — extracting text");

    const rawText = extractResponseText(response);

    if (!rawText) {
      logger.error(
        "[geminiService] Response contained no usable text. " +
        "Finish reason:", response?.candidates?.[0]?.finishReason ?? "unknown"
      );
      throw new ApiError(502,
        "Gemini returned an empty analysis. This can happen when the model blocks " +
        "the request for safety reasons or runs out of tokens. Please rephrase and retry."
      );
    }

    logger.info(
      `[geminiService] Raw text received (${rawText.length} chars) — parsing JSON`
    );

    let raw;
    try {
      // Strip markdown code fences in case the model wrapped the JSON
      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```\s*$/i, "")
        .trim();
      raw = JSON.parse(cleaned);
    } catch {
      logger.warn(
        "[geminiService] Response not parseable JSON. First 200 chars:",
        rawText.slice(0, 200)
      );
      throw new ApiError(502,
        "Gemini returned a malformed analysis (not valid JSON). " +
        "Nothing was saved — please retry."
      );
    }

    const analysis = validateAnalysis(raw);
    logger.info(
      `[geminiService] Analysis validated — urgency: ${analysis.urgencyLevel}, ` +
      `symptoms: ${analysis.symptoms.length}`
    );

    return { analysis, summaryText: renderSummaryText(analysis), model };
  },
};
