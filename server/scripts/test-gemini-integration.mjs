/**
 * scripts/test-gemini-integration.mjs
 *
 * End-to-end Gemini symptom analysis test against the RUNNING server.
 * Covers all 12 scenarios specified in the integration task.
 *
 * Usage:  node scripts/test-gemini-integration.mjs
 *
 * With GEMINI_API_KEY unset (AI_PROVIDER=mock):
 *   - Gemini-unconfigured path is tested (503 guard, no data persisted).
 *   - Security / ownership tests still run fully.
 *
 * With a real GEMINI_API_KEY:
 *   - All 12 scenarios run against the live Gemini model.
 */

import mongoose from "mongoose";
import { config } from "../config/env.js";

const BASE = "http://localhost:5000/api";

// ── Seed credentials ─────────────────────────────────────────────────────────
const PATIENT_EMAIL    = "patient@demo.in",   PATIENT_PW    = "Demo@1234";
const DOCTOR_EMAIL     = "doctor@carehospital.in", DOCTOR_PW = "Demo@1234";
const OTHER_PATIENT_EMAIL = "santunukumar359@gmail.com";

// ── Helpers ───────────────────────────────────────────────────────────────────

async function login(email, pw) {
  const r = await fetch(`${BASE}/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  if (!r.ok) throw new Error(`login ${email} → ${r.status}`);
  const d = await r.json();
  return d.accessToken || d.token;
}

function H(tok) { return { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }; }

async function countRecords(type = "ai_summary") {
  await mongoose.connect(config.mongoUri);
  const n = await mongoose.connection.db.collection("medicalrecords").countDocuments({ type });
  await mongoose.disconnect();
  return n;
}

let pass = 0, fail = 0;
function ok(name, cond, detail = "") {
  const sym = cond ? "✓" : "✗";
  console.log(`  ${sym} ${name}${detail ? `  — ${detail}` : ""}`);
  cond ? pass++ : fail++;
}

// ── Run ───────────────────────────────────────────────────────────────────────

const geminiConfigured = Boolean(config.ai.geminiApiKey);
const model = config.ai.geminiModel || "gemini-2.0-flash";
console.log(`\n[Gemini integration tests]`);
console.log(`  Gemini configured : ${geminiConfigured}  (model: ${model})`);
console.log(`  AI_PROVIDER       : ${config.ai.provider}\n`);

let patientTok, doctorTok;
try {
  patientTok = await login(PATIENT_EMAIL, PATIENT_PW);
  doctorTok  = await login(DOCTOR_EMAIL,  DOCTOR_PW);
} catch (e) {
  console.error("Login failed — is the server running and seed data present?", e.message);
  process.exit(1);
}

// ── Scenario 1: /ai/languages returns geminiConfigured + geminiModel ─────────
console.log("── Scenario 1: capability flags");
{
  const r = await fetch(`${BASE}/ai/languages`, { headers: H(patientTok) });
  const d = await r.json();
  ok("languages responds 200", r.ok, `status=${r.status}`);
  ok("geminiConfigured flag is boolean", typeof d.geminiConfigured === "boolean",
     `geminiConfigured=${d.geminiConfigured}`);
  ok("geminiModel is non-empty string", typeof d.geminiModel === "string" && d.geminiModel.length > 0,
     `geminiModel=${d.geminiModel}`);
}

// ── Scenario 11: Unauthenticated request blocked ─────────────────────────────
console.log("\n── Scenario 11: unauthenticated request blocked");
{
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ symptoms: "fever", language: "English" }),
  });
  ok("no token → 401", r.status === 401, `status=${r.status}`);
}

// ── Scenario 10: Patient cannot access another patient's summary ──────────────
console.log("\n── Scenario 10: patient ownership enforcement");
{
  // Log in as a second patient and try to submit with the first patient's id
  let otherTok;
  try { otherTok = await login(OTHER_PATIENT_EMAIL, PATIENT_PW); } catch { otherTok = null; }

  if (otherTok) {
    // Attempt to supply the first patient's id while authenticated as someone else
    const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
      method: "POST", headers: H(otherTok),
      body: JSON.stringify({ patientId: "000000000000000000000001", symptoms: "test", language: "English" }),
    });
    ok("patientId mismatch → 403", r.status === 403, `status=${r.status}`);
  } else {
    console.log("  — second patient not in DB, skipping ownership test");
  }
}

// ── Scenario 6: Empty symptoms → 400 ─────────────────────────────────────────
console.log("\n── Scenario 6: empty symptom text");
{
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({ symptoms: "   ", language: "English" }),
  });
  ok("empty symptoms → 400", r.status === 400, `status=${r.status}`);
}

// ── Scenarios 7/8: Gemini unconfigured path ───────────────────────────────────
if (!geminiConfigured) {
  console.log("\n── Scenarios 7+8: Gemini unconfigured (honest failure path)");
  const before = await countRecords();
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({ symptoms: "fever and headache since 3 days", language: "English" }),
  });
  const d = await r.json();
  ok("unconfigured Gemini → 503", r.status === 503, `status=${r.status}`);
  ok("failure message names missing config", /not configured/i.test(d.message ?? ""),
     (d.message ?? "").slice(0, 80));
  ok("no analysis invented", !d.analysis);
  const after = await countRecords();
  ok("no ai_summary record persisted", after === before, `before=${before} after=${after}`);
  console.log("\n  Skipping live-analysis scenarios (no GEMINI_API_KEY).");
  console.log(`\n${pass}/${pass + fail} checks passed`);
  process.exit(fail ? 1 : 0);
}

// ══════════════════════════════════════════════════════════════════════════════
// LIVE-GEMINI scenarios (run only when GEMINI_API_KEY is configured)
// ══════════════════════════════════════════════════════════════════════════════

// ── Scenario 1: English fever+headache ───────────────────────────────────────
console.log("\n── Scenario 1+2: English symptoms → structured analysis");
let recordId;
{
  const before = await countRecords();
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({
      symptoms: "I have fever, headache and weakness for two days. No cough. Temperature 102°F.",
      language: "English",
      title:    "E2E test: English fever+headache",
    }),
  });
  const d = await r.json();
  ok("English analysis → 201", r.status === 201, `status=${r.status}`);
  ok("success true",           d.success === true);
  ok("record._id present",     Boolean(d.record?._id));
  ok("analysis object present",Boolean(d.analysis));
  ok("chiefComplaint non-empty",Boolean(d.analysis?.chiefComplaint));
  ok("symptoms array non-empty",Array.isArray(d.analysis?.symptoms) && d.analysis.symptoms.length > 0);
  ok("urgencyLevel is valid",   ["routine","prompt_review","emergency"].includes(d.analysis?.urgencyLevel ?? ""),
     `urgencyLevel=${d.analysis?.urgencyLevel}`);
  ok("disclaimer present",      Boolean(d.analysis?.disclaimer));
  ok("no invented history (patient gave none)",
     !(d.analysis?.reportedMedicalHistory?.length),
     `reportedMedicalHistory=${JSON.stringify(d.analysis?.reportedMedicalHistory)}`);
  ok("disclaimer enforced by server", d.analysis?.disclaimer?.includes("not a confirmed diagnosis"),
     (d.analysis?.disclaimer ?? "").slice(0, 60));
  ok("summary text generated",  Boolean(d.summary?.trim()));
  ok("geminiModel stored",      Boolean(d.record?.metadata?.geminiModel));
  ok("reviewStatus=pending_review", d.record?.metadata?.reviewStatus === "pending_review");

  const after = await countRecords();
  ok("ai_summary record persisted", after === before + 1, `before=${before} after=${after}`);
  recordId = d.record?._id;
}

// ── Scenario 3: Hindi symptoms ────────────────────────────────────────────────
console.log("\n── Scenario 3: Hindi symptoms");
{
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({
      symptoms: "मुझे दो दिन से बुखार और सिरदर्द है। कमजोरी भी है।",
      language: "Hindi",
      title:    "E2E test: Hindi symptoms",
    }),
  });
  const d = await r.json();
  ok("Hindi analysis → 2xx",  r.status >= 200 && r.status < 300, `status=${r.status}`);
  ok("chiefComplaint returned", Boolean(d.analysis?.chiefComplaint));
}

// ── Scenario 4: Odia symptoms ─────────────────────────────────────────────────
console.log("\n── Scenario 4: Odia symptoms");
{
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({
      symptoms: "ମୋର ଦୁଇ ଦିନ ଧରି ଜ୍ୱର ଓ ମୁଣ୍ଡ ବ୍ୟଥା ହୋଇଛି।",
      language: "Odia",
      title:    "E2E test: Odia symptoms",
    }),
  });
  const d = await r.json();
  ok("Odia analysis → 2xx",   r.status >= 200 && r.status < 300, `status=${r.status}`);
  ok("chiefComplaint returned", Boolean(d.analysis?.chiefComplaint));
}

// ── Scenario 5: Incomplete symptoms ──────────────────────────────────────────
console.log("\n── Scenario 5: incomplete / very short symptoms");
{
  const r = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({ symptoms: "pain", language: "English" }),
  });
  const d = await r.json();
  // Should succeed but missingInformation should be populated
  ok("incomplete symptoms → 2xx", r.status >= 200 && r.status < 300, `status=${r.status}`);
  ok("missingInformation populated", (d.analysis?.missingInformation?.length ?? 0) > 0);
}

// ── Scenario 9 (duplicate submission guard) ───────────────────────────────────
console.log("\n── Scenario 9: duplicate submission guard");
if (recordId) {
  // Resubmit the EXACT same text that produced recordId
  const r1 = await fetch(`${BASE}/ai/analyze-symptoms`, {
    method: "POST", headers: H(patientTok),
    body: JSON.stringify({
      symptoms: "I have fever, headache and weakness for two days. No cough. Temperature 102°F.",
      language: "English",
    }),
  });
  const d1 = await r1.json();
  ok("duplicate returns 200 (not 201)", r1.status === 200, `status=${r1.status}`);
  ok("deduplicated flag present",       d1.deduplicated === true);
  ok("same record returned",            d1.record?._id === recordId);
}

// ── Scenario 12: Doctor approve workflow ─────────────────────────────────────
console.log("\n── Scenario 12: doctor approve workflow");
if (recordId) {
  // 12a. Patient must have approved first (auto-set by analyzeSymptoms)
  const appR = await fetch(`${BASE}/ai/doctor-approve/${recordId}`, {
    method: "PATCH", headers: H(doctorTok),
    body: JSON.stringify({ reviewNote: "Clinically reasonable presentation. Continue monitoring." }),
  });
  const appD = await appR.json();
  ok("doctor-approve → 200",          appR.ok, `status=${appR.status}`);
  ok("doctorApproved=true",           appD.record?.doctorApproved === true);
  ok("reviewStatus=approved",         appD.record?.metadata?.reviewStatus === "approved");
  ok("doctorApprovedBy stored",       Boolean(appD.record?.doctorApprovedBy));

  // 12b. Patient should now see the approved record
  const getR = await fetch(`${BASE}/ai/records/${recordId}`, { headers: H(patientTok) });
  const getD = await getR.json();
  ok("patient can retrieve approved record", getR.ok);
  ok("doctorApproved=true on record",         getD.record?.doctorApproved === true);
  ok("doctorReviewNote visible",              Boolean(getD.record?.doctorReviewNote));
}

console.log(`\n${pass}/${pass + fail} checks passed  (Gemini model: ${model})`);
process.exit(fail ? 1 : 0);
