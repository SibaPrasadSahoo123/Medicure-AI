/**
 * scripts/test-symptom-confirm-flow.mjs
 *
 * Verifies the patient-confirmed symptom text path against the RUNNING server:
 *   1. POST /ai/summarise (free text)          → creates an ai_summary record
 *   2. POST /ai/summarise/:id  with EDITED text → patient-corrected text wins,
 *      is persisted on the record, and the offline draft restates THAT text
 *      (proving nothing clinical is invented and edits are honoured).
 */
const BASE = "http://localhost:5000/api";
const EMAIL = "patient@demo.in", PASSWORD = "Demo@1234";

const ORIGINAL = "I have a headache since yesterday and feel tired.";
const EDITED   = "I have a headache since three days and also feel dizzy when standing up.";

async function login() {
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!res.ok) throw new Error(`login failed ${res.status}`);
  return (await res.json()).accessToken;
}

async function main() {
  let pass = 0, fail = 0;
  const ok = (name, cond, detail = "") => {
    console.log(`${cond ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
    cond ? pass++ : fail++;
  };
  const H = (token) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });

  const token = await login();

  // Step 1 — free-text summary creates the record
  const first = await fetch(`${BASE}/ai/summarise`, {
    method: "POST", headers: H(token),
    body: JSON.stringify({ text: ORIGINAL, language: "en-IN", title: "E2E confirm-flow probe" }),
  });
  const firstBody = await first.json();
  ok("free-text summarise succeeded", first.ok, `status=${first.status}`);
  const recordId = firstBody.record?._id;
  ok("ai_summary record created", Boolean(recordId));

  // Step 2 — patient-edited confirmation on the SAME record
  const second = await fetch(`${BASE}/ai/summarise/${recordId}`, {
    method: "POST", headers: H(token),
    body: JSON.stringify({ text: EDITED, language: "en-IN" }),
  });
  const secondBody = await second.json();
  ok("confirmed-text summarise succeeded", second.ok, `status=${second.status}`);

  // The offline draft must restate the EDITED text, never the original.
  ok(
    "AI draft derived from patient-CONFIRMED text",
    (secondBody.summary ?? "").includes("three days") && (secondBody.summary ?? "").includes("dizzy"),
    "edited symptoms present in draft"
  );
  ok(
    "original unconfirmed wording not carried into draft",
    !(secondBody.summary ?? "").includes("since yesterday"),
  );

  // Persisted state check via the records endpoint
  const fetched = await fetch(`${BASE}/ai/records/${recordId}`, { headers: H(token) });
  const record = (await fetched.json()).record;
  ok("record retrievable by patient", fetched.ok);
  ok(
    "patientCorrected persisted with edited text",
    record?.patientCorrected === EDITED,
    `patientCorrected=${(record?.patientCorrected ?? "").slice(0, 40)}…`
  );
  ok(
    "sections stored for structured rendering",
    Boolean(record?.metadata?.sections?.reportedSymptoms?.length),
  );

  console.log(`\n${pass}/${pass + fail} confirm-flow checks passed`);
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error("confirm-flow test crashed:", e); process.exit(1); });
