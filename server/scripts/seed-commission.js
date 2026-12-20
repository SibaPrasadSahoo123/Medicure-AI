/**
 * Seed the global default CommissionSettings document.
 * Run once: node server/scripts/seed-commission.js
 *
 * This creates the global rule (hospitalId = null) with 10/15/75 split
 * if it does not already exist. Safe to re-run.
 */
import dotenv from "dotenv";
dotenv.config({ path: new URL("../../server/.env", import.meta.url).pathname });

import mongoose from "mongoose";
import { CommissionSettings } from "../models/CommissionSettings.js";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/medicure_ai";

async function run() {
  await mongoose.connect(uri);
  console.log("[seed-commission] Connected to MongoDB");

  const existing = await CommissionSettings.findOne({ hospitalId: null });
  if (existing) {
    console.log("[seed-commission] Global rule already exists:", existing.toJSON());
  } else {
    const rule = await CommissionSettings.create({
      hospitalId:  null,
      platformPct: 10,
      hospitalPct: 15,
      doctorPct:   75,
      routeEnabled: false,
      notes: "Default global split — created by seed script",
    });
    console.log("[seed-commission] Created global rule:", rule.toJSON());
  }

  await mongoose.disconnect();
  console.log("[seed-commission] Done.");
}

run().catch(e => { console.error(e); process.exit(1); });
