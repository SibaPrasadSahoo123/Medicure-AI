/**
 * End-to-end AI workflow test (mock provider, no real API calls).
 * Run while the server is live: node scripts/test-ai.js
 */
const BASE = "http://localhost:5000/api";

async function login(email, pw) {
  const r = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  if (!r.ok) throw new Error(`login ${email} → ${r.status}: ${await r.text()}`);
  return (await r.json()).accessToken;
}

async function req(method, path, token, body) {
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await r.json();
  return { status: r.status, data };
}

function ok(label, status, data) {
  const pass = status >= 200 && status < 300 && data.success !== false;
  console.log(`${pass ? "✓" : "✗"} ${label.padEnd(45)} ${status}`);
  if (!pass) console.log("  BODY:", JSON.stringify(data).slice(0, 200));
  return pass;
}

async function main() {
  let pass = 0, fail = 0;
  const check = (label, status, data) => { ok(label, status, data) ? pass++ : fail++; };

  // Login as patient and doctor
  const patToken = await login("patient@demo.in", "Demo@1234");
  const docToken = await login("doctor@carehospital.in", "Demo@1234");
  console.log("Logged in as patient + doctor\n");

  // 1. List supported languages
  let r = await req("GET", "/ai/languages", patToken);
  check("GET /ai/languages", r.status, r.data);
  console.log("  Languages:", r.data.languages?.map(l => l.code).join(", "));

  // 2. Summarise free text (mock provider)
  r = await req("POST", "/ai/summarise", patToken, {
    text: "Total Cholesterol: 210. LDL: 138. Blood pressure: 128/84. Patient reports chest pain on exertion.",
    language: "en-IN",
    title: "Test AI summary",
  });
  check("POST /ai/summarise (free text)", r.status, r.data);
  const recordId = r.data.record?._id;
  console.log("  Mismatches found:", r.data.mismatches?.length ?? 0);
  console.log("  Disclaimer present:", !!r.data.disclaimer);

  if (!recordId) { console.log("\n✗ No record created — aborting remaining tests"); process.exit(1); }

  // 3. Patient approve with correction
  r = await req("PATCH", `/ai/patient-approve/${recordId}`, patToken, {
    correctedText: "Patient reviewed and corrected: Total Cholesterol 210, LDL 138, BP 128/84.",
  });
  check("PATCH /ai/patient-approve/:id", r.status, r.data);

  // 4. Doctor cannot approve without patient approval (already done above — test with fresh record)
  const r2 = await req("POST", "/ai/summarise", patToken, {
    text: "Blood sugar fasting: 110 mg/dL", language: "en-IN",
  });
  const rec2 = r2.data.record?._id;
  if (rec2) {
    r = await req("PATCH", `/ai/doctor-approve/${rec2}`, docToken, { reviewNote: "Reviewed." });
    const shouldFail = r.status === 400 && !r.data.success;
    console.log(`${shouldFail ? "✓" : "✗"} ${"Doctor approve without patient step (must 400)".padEnd(45)} ${r.status}`);
    shouldFail ? pass++ : fail++;
  }

  // 5. Doctor approve the first record (patient already approved)
  r = await req("PATCH", `/ai/doctor-approve/${recordId}`, docToken, {
    reviewNote: "Findings noted. Borderline LDL and BP reviewed. Exertional chest pain warrants ECG. No diagnosis made here.",
  });
  check("PATCH /ai/doctor-approve/:id", r.status, r.data);
  console.log("  Doctor note saved:", !!r.data.record?.doctorReviewNote);

  // 6. List AI records as patient
  r = await req("GET", "/ai/records", patToken);
  check("GET /ai/records (patient)", r.status, r.data);
  console.log("  Records returned:", r.data.items?.length);

  // 7. Get single record
  r = await req("GET", `/ai/records/${recordId}`, patToken);
  check("GET /ai/records/:id (patient)", r.status, r.data);

  // 8. List mismatches
  r = await req("GET", "/ai/mismatches", patToken);
  check("GET /ai/mismatches", r.status, r.data);
  console.log("  Unreviewed mismatches:", r.data.items?.length);

  console.log(`\n${pass}/${pass + fail} AI tests passed`);
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.error("FATAL:", e.message); process.exit(1); });
