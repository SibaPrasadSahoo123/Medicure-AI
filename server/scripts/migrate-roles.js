/**
 * scripts/migrate-roles.js — one-shot canonical-role migration.
 *
 * Rewrites the legacy Laboratory Staff role alias `lab_staff` to the canonical
 * `laboratory_staff` identifier across every collection that stores a role:
 *   users.role, hospitalmemberships.role, auditlogs.actorRole.
 *
 * Safe to re-run: matches only the legacy value, changes nothing else, and
 * never touches passwords or profile data.
 *
 * Usage: node scripts/migrate-roles.js   (server stopped)
 */
import { connectDB, disconnectDB } from "../config/db.js";
import mongoose from "mongoose";

const LEGACY = "lab_staff";
const CANON  = "laboratory_staff";

async function migrate() {
  await connectDB();
  const db = mongoose.connection.db;

  const targets = [
    { coll: "users",                field: "role" },
    { coll: "hospitalmemberships", field: "role" },
    { coll: "auditlogs",            field: "actorRole" },
  ];

  let total = 0;
  for (const { coll, field } of targets) {
    const r = await db.collection(coll).updateMany(
      { [field]: LEGACY },
      { $set: { [field]: CANON } }
    );
    console.log(`[migrate] ${coll}.${field}: ${r.modifiedCount} document(s) updated`);
    total += r.modifiedCount;
  }

  // Verification pass — no legacy values may remain anywhere.
  let leftovers = 0;
  for (const { coll, field } of targets) {
    const n = await db.collection(coll).countDocuments({ [field]: LEGACY });
    if (n > 0) console.error(`[migrate] WARNING ${coll}.${field} still has ${n} legacy docs`);
    leftovers += n;
  }

  // Also report per-role user counts for the verification table.
  const users = db.collection("users");
  for (const role of ["super_admin", "hospital_admin", "doctor", "nurse", "patient", "laboratory_staff", "pharmacist", "caregiver"]) {
    const n = await users.countDocuments({ role });
    console.log(`[verify] users role=${role.padEnd(18)} count=${n}`);
  }

  console.log(`[migrate] done. ${total} document(s) migrated, ${leftovers} legacy remaining.`);
  await disconnectDB();
  process.exit(leftovers ? 1 : 0);
}

migrate().catch((err) => {
  console.error("[migrate] failed:", err);
  process.exit(1);
});
