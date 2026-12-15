/**
 * scripts/migrate-staff-firebase.js
 *
 * One-shot migration: creates Firebase Authentication accounts for every
 * existing staff member (doctor, nurse, laboratory_staff, pharmacist) in
 * MongoDB who does NOT yet have a firebaseUid.
 *
 * This fixes the "Invalid email or password" problem for staff accounts
 * that were created before the Firebase Auth integration was added.
 *
 * Usage:
 *   1. Make sure the server is STOPPED (this script connects to MongoDB directly).
 *   2. node scripts/migrate-staff-firebase.js
 *
 * Requirements:
 *   - FIREBASE_API_KEY must be set in server/.env  (same as VITE_FIREBASE_API_KEY)
 *   - OR FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (service account)
 *
 * The script sets each staff member's Firebase password to a temporary value
 * ("Medicure@Change1") and prints a summary at the end.
 * Remind those staff members to reset their password via Forgot Password.
 */

import { connectDB, disconnectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { config } from "../config/env.js";
import https from "https";
import admin from "firebase-admin";
import dotenv from "dotenv";
dotenv.config();

const TEMP_PASSWORD = "Medicure@Change1"; // staff must reset on first login
const STAFF_ROLES   = ["doctor", "nurse", "laboratory_staff", "pharmacist"];

// ── Firebase helpers ──────────────────────────────────────────────────────────

function hasFullAdminCreds() {
  const { clientEmail, privateKey } = config.firebase ?? {};
  return (
    clientEmail && !clientEmail.startsWith("REPLACE") &&
    privateKey  && !privateKey.startsWith("REPLACE") && privateKey.includes("BEGIN PRIVATE KEY")
  );
}

function ensureAdmin() {
  if (!admin.apps.length) {
    const { projectId, clientEmail, privateKey } = config.firebase;
    admin.initializeApp({ credential: admin.credential.cert({ projectId, clientEmail, privateKey }) });
  }
}

function restPost(url, body) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const payload = JSON.stringify(body);
    const opts = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) },
    };
    const req = https.request(opts, (res) => {
      let data = "";
      res.on("data", c => (data += c));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    });
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

async function createFirebaseUser(email, name) {
  if (hasFullAdminCreds()) {
    ensureAdmin();
    const rec = await admin.auth().createUser({
      email, password: TEMP_PASSWORD, displayName: name, emailVerified: false,
    });
    return { uid: rec.uid, strategy: "admin-sdk" };
  }

  const apiKey = config.firebase?.apiKey;
  if (!apiKey || apiKey.startsWith("REPLACE")) {
    throw new Error("FIREBASE_API_KEY not set in server/.env");
  }

  const result = await restPost(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    { email, password: TEMP_PASSWORD, returnSecureToken: false }
  );
  if (result.error) {
    throw Object.assign(new Error(result.error.message), { code: result.error.message });
  }
  return { uid: result.localId, strategy: "rest-api" };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  await connectDB();
  console.log("[migrate] Connected to MongoDB\n");

  const staff = await User.find({
    role:        { $in: STAFF_ROLES },
    $or: [{ firebaseUid: { $exists: false } }, { firebaseUid: null }, { firebaseUid: "" }],
  });

  if (staff.length === 0) {
    console.log("[migrate] All staff members already have Firebase accounts. Nothing to do.");
    await disconnectDB();
    return;
  }

  console.log(`[migrate] Found ${staff.length} staff member(s) without Firebase accounts:\n`);

  let created = 0, skipped = 0, failed = 0;

  for (const user of staff) {
    process.stdout.write(`  ${user.name.padEnd(28)} (${user.role.padEnd(18)}) ${user.email} … `);
    try {
      const { uid, strategy } = await createFirebaseUser(user.email, user.name);
      user.firebaseUid = uid;
      await user.save();
      console.log(`✓ UID ${uid}  [${strategy}]`);
      created++;
    } catch (err) {
      const msg = err?.message ?? String(err);
      if (msg === "EMAIL_EXISTS") {
        // Firebase already has an account — look it up and link it
        try {
          if (hasFullAdminCreds()) {
            ensureAdmin();
            const existing = await admin.auth().getUserByEmail(user.email);
            user.firebaseUid = existing.uid;
            await user.save();
            console.log(`→ linked existing UID ${existing.uid}`);
            created++;
          } else {
            console.log(`⚠ email already in Firebase but can't look up without Admin SDK`);
            skipped++;
          }
        } catch (lookupErr) {
          console.log(`✗ link failed: ${lookupErr?.message}`);
          failed++;
        }
      } else {
        console.log(`✗ ${msg}`);
        failed++;
      }
    }
    // Small delay to stay within Firebase rate limits
    await new Promise(r => setTimeout(r, 200));
  }

  console.log(`
  ─────────────────────────────────────────────
  Migration complete:
    Created / linked : ${created}
    Skipped          : ${skipped}
    Failed           : ${failed}
  ─────────────────────────────────────────────
  Temporary password used : "${TEMP_PASSWORD}"

  IMPORTANT: Notify all migrated staff members that their temporary
  password is "${TEMP_PASSWORD}". They should log in and use Forgot
  Password to set their own password immediately.
  `);

  await disconnectDB();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error("[migrate] Fatal error:", err);
  process.exit(1);
});
