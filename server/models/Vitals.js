import mongoose from "mongoose";

/**
 * Medicure AI — Vitals (time-series health readings)
 * =====================================================
 * One document per single vital-sign recording session.
 * Any field that wasn't measured during that session is simply absent.
 *
 * Recording sources:
 *   nurse          — recorded during a ward round
 *   patient_self   — patient self-measured at home
 *   device         — imported from a connected health device
 *   caregiver      — recorded by an authorised caregiver
 *
 * Charts are built by querying { patientId } sorted by recordedAt,
 * then extracting whichever numeric fields exist.
 */

const vitalsSchema = new mongoose.Schema(
  {
    patientId:  { type: mongoose.Schema.Types.ObjectId, ref: "User",    required: true, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User",    required: true },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },
    recordedAt: { type: Date, default: Date.now, index: true },

    // Measurements — all optional so a recording can capture any subset.
    bloodPressureSystolic:  { type: Number, min: 0 },   // mmHg
    bloodPressureDiastolic: { type: Number, min: 0 },   // mmHg
    heartRate:              { type: Number, min: 0 },   // bpm
    temperature:            { type: Number },           // °C
    oxygenSaturation:       { type: Number, min: 0, max: 100 }, // %
    bloodGlucose:           { type: Number, min: 0 },   // mg/dL
    weightKg:               { type: Number, min: 0 },
    heightCm:               { type: Number, min: 0 },
    bmi:                    { type: Number, min: 0 },   // auto-computed if height+weight given

    source: {
      type: String,
      enum: ["nurse", "patient_self", "device", "caregiver"],
      default: "nurse",
    },
    notes: { type: String, maxlength: 500 },
  },
  { timestamps: true }
);

vitalsSchema.index({ patientId: 1, recordedAt: -1 });

export const Vitals = mongoose.model("Vitals", vitalsSchema);
