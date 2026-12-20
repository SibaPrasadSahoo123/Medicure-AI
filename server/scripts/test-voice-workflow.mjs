/**
 * scripts/test-voice-workflow.mjs
 *
 * End-to-end verification of the voice-recording pipeline against the RUNNING
 * server (http://localhost:5000). Uses real HTTP + a real (tiny, silent) WAV
 * payload so the request path, multer audio acceptance, empty-recording guard
 * and STT configuration handling are all exercised.
 *
 * With AI_PROVIDER=mock the expected outcome is the honest failure path:
 *   - GET /ai/languages        → sttConfigured === false
 *   - POST /ai/upload-audio    → 503 "Speech-to-text is not configured…"
 *   - NO MedicalRecord row is created for the upload
 *
 * After the administrator configures a real provider (openai/gemini + key),
 * re-running this script exercises the live transcription path instead:
 *   - languages.sttConfigured === true
 *   - upload-audio returns transcribedText (asserted non-empty when configured)
 */
import mongoose from "mongoose";
import { config } from "../config/env.js";

const BASE = "http://localhost:5000/api";
const PATIENT_EMAIL = "patient@demo.in";
const PATIENT_PASSWORD = "Demo@1234";

// ── Build a minimal but genuine WAV (silence) larger than the empty guard ────
function makeWav(bytes = 8192) {
  const dataLen = bytes - 44;
  const buf = Buffer.alloc(bytes);
  buf.write("RIFF", 0);                      // RIFF header
  buf.writeUInt32LE(36 + dataLen, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);                 // PCM chunk size
  buf.writeUInt16LE(1, 20);                  // PCM format
  buf.writeUInt16LE(1, 22);                  // mono
  buf.writeUInt32LE(16000, 24);              // sample rate
  buf.writeUInt32LE(32000, 28);              // byte rate
  buf.writeUInt16LE(2, 32);                  // block align
  buf.writeUInt16LE(16, 34);                 // bits per sample
  buf.write("data", 36);
  buf.writeUInt32LE(dataLen, 40);
  // samples left zeroed = genuine silent audio payload
  return buf;
}

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: PATIENT_EMAIL, password: PATIENT_PASSWORD }),
  });
  if (!res.ok) throw new Error(`patient login failed: ${res.status}`);
  return (await res.json()).accessToken;
}

async function countVoiceRecords() {
  await mongoose.connect(config.mongoUri);
  const col = mongoose.connection.db.collection("medicalrecords");
  const n = await col.countDocuments({ type: "voice_note" });
  await mongoose.disconnect();
  return n;
}

async function main() {
  let pass = 0, fail = 0;
  const ok = (name, cond, detail = "") => {
    console.log(`${cond ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
    cond ? pass++ : fail++;
  };

  const token = await login();

  // ── 1. STT capability flag ──────────────────────────────────────────────
  let sttConfigured = null;
  {
    const res = await fetch(`${BASE}/ai/languages`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await res.json();
    sttConfigured = body.sttConfigured;
    ok("GET /ai/languages responds", res.ok && Array.isArray(body.languages));
    ok(
      "sttConfigured flag present and boolean",
      typeof sttConfigured === "boolean",
      `sttConfigured=${sttConfigured}`
    );
  }

  const before = await countVoiceRecords();

  // ── 2. Upload a genuine WAV through the real multipart path ─────────────
  {
    const fd = new FormData();
    fd.append("audio", new Blob([makeWav(8192)], { type: "audio/wav" }), "recording.wav");
    fd.append("language", "en-IN");
    fd.append("title", "E2E voice workflow probe");

    const res = await fetch(`${BASE}/ai/upload-audio`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const body = await res.json();

    if (sttConfigured === false) {
      // Honest-failure contract with the mock provider
      ok("upload-audio rejected when STT unconfigured", res.status === 503, `status=${res.status}`);
      ok(
        "failure names the missing configuration",
        /not configured/i.test(body.message ?? ""),
        (body.message ?? "").slice(0, 90)
      );
      ok(
        "no invented transcription is returned",
        !body.transcribedText,
        "transcribedText absent"
      );
    } else {
      // Real provider configured → transcription must contain actual speech text
      ok("upload-audio accepted", res.ok, `status=${res.status}`);
      ok(
        "real transcription returned",
        Boolean(body.transcribedText && body.transcribedText.trim().length > 0),
        `${(body.transcribedText ?? "").slice(0, 60)}…`
      );
    }
  }

  const after = await countVoiceRecords();
  if (sttConfigured === false) {
    ok(
      "no voice_note record persisted on failed transcription",
      after === before,
      `before=${before} after=${after}`
    );
  } else {
    ok(
      "voice_note record persisted after real transcription",
      after === before + 1,
      `before=${before} after=${after}`
    );
  }

  console.log(`\n${pass}/${pass + fail} voice-workflow checks passed`);
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.error("voice workflow test crashed:", e);
  process.exit(1);
});
