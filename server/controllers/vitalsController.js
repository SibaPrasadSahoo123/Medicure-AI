/**
 * Medicure AI — Vitals Controller
 * =================================
 * Records and retrieves time-series patient vital-sign data.
 *
 * Authorisation
 *   READ   — patient (own only), doctor, nurse, hospital_admin, super_admin,
 *            caregiver (only when consent includes "vitals" scope)
 *   WRITE  — nurse, doctor, hospital_admin, super_admin;
 *            patient (self-recorded readings only);
 *            caregiver only via the caregiver portal (not this route)
 */

import { Vitals }        from "../models/Vitals.js";
import { PatientConsent } from "../models/PatientConsent.js";
import { ApiError }      from "../utils/ApiError.js";
import { paginate }      from "../utils/paginate.js";
import { auditService }  from "../services/auditService.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

function ownPatientId(req) {
  return req.user.role === "patient" ? String(req.user._id) : null;
}

async function assertCanRead(req, patientId) {
  const role = req.user.role;
  if (role === "super_admin") return;
  if (role === "patient" && String(req.user._id) === patientId) return;
  if (["doctor", "nurse", "hospital_admin"].includes(role)) return;
  if (role === "caregiver") {
    const consent = await PatientConsent.findOne({
      patientId,
      grantedToId: req.user._id,
      status: "active",
      scope: "vitals",
      expiresAt: { $gt: new Date() },
    });
    if (!consent) throw ApiError.forbidden("You are not authorised to view this patient's vitals.");
    return;
  }
  throw ApiError.forbidden("Not authorised to view vitals.");
}

function computeBmi(weight, height) {
  if (!weight || !height || height <= 0) return undefined;
  const hm = height / 100;
  return Math.round((weight / (hm * hm)) * 10) / 10;
}

// ── Handlers ─────────────────────────────────────────────────────────────────

export const listVitals = async (req, res, next) => {
  try {
    const patientId = req.query.patientId || ownPatientId(req);
    if (!patientId) throw ApiError.badRequest("patientId is required.");
    await assertCanRead(req, patientId);

    // Optional time-range filter.
    const filter = { patientId };
    if (req.query.from || req.query.to) {
      filter.recordedAt = {};
      if (req.query.from) filter.recordedAt.$gte = new Date(req.query.from);
      if (req.query.to)   filter.recordedAt.$lte = new Date(req.query.to);
    }

    const result = await paginate(Vitals, filter, {
      page:  req.query.page,
      limit: req.query.limit ?? 200,  // higher default for chart data
      sort:  "recordedAt",            // ascending for chart x-axis
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const createVitals = async (req, res, next) => {
  try {
    const role = req.user.role;
    const patientId = role === "patient"
      ? String(req.user._id)
      : req.body.patientId;

    if (!patientId) throw ApiError.badRequest("patientId is required.");

    // Patients can only record their own vitals.
    if (role === "patient" && patientId !== String(req.user._id)) {
      throw ApiError.forbidden("Patients can only record their own vitals.");
    }

    const {
      bloodPressureSystolic, bloodPressureDiastolic,
      heartRate, temperature, oxygenSaturation,
      bloodGlucose, weightKg, heightCm,
      recordedAt, source, notes,
    } = req.body;

    const bmi = computeBmi(weightKg, heightCm);

    const record = await Vitals.create({
      patientId,
      recordedBy: req.user._id,
      hospitalId: req.user.hospitalId,
      recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
      bloodPressureSystolic,
      bloodPressureDiastolic,
      heartRate,
      temperature,
      oxygenSaturation,
      bloodGlucose,
      weightKg,
      heightCm,
      bmi,
      source: source ?? (role === "patient" ? "patient_self" : "nurse"),
      notes,
    });

    await auditService.log({
      actorId:    req.user._id,
      actorRole:  req.user.role,
      action:     "vitals.create",
      targetType: "vitals",
      targetId:   record._id,
      meta:       { patientId },
    });

    res.status(201).json({ success: true, record });
  } catch (err) {
    next(err);
  }
};

export const getLatestVitals = async (req, res, next) => {
  try {
    const patientId = req.query.patientId || ownPatientId(req);
    if (!patientId) throw ApiError.badRequest("patientId is required.");
    await assertCanRead(req, patientId);

    const latest = await Vitals.findOne({ patientId }).sort({ recordedAt: -1 });
    res.json({ success: true, record: latest ?? null });
  } catch (err) {
    next(err);
  }
};
