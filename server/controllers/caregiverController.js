import { Caregiver } from "../models/Caregiver.js";
import { PatientConsent } from "../models/PatientConsent.js";
import { User } from "../models/User.js";
import { Patient } from "../models/Patient.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listCaregivers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patientId = req.user._id;
    if (req.user.role === "caregiver") filter.userId = req.user._id;
    const result = await paginate(Caregiver, filter, {
      page: req.query.page,
      limit: req.query.limit,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getCaregiver = async (req, res, next) => {
  try {
    const cg = await Caregiver.findById(req.params.id).populate("userId", "name email");
    if (!cg) throw ApiError.notFound("Caregiver not found");
    res.json({ success: true, caregiver: cg });
  } catch (err) {
    next(err);
  }
};

export const createCaregiver = async (req, res, next) => {
  try {
    // A caregiver registers with themselves as the user and nominates a patient.
    const { patientId, relation, authorisedFields, purpose, expiresAt } = req.body;

    // Confirm the patient exists.
    const patient = await Patient.findOne({ userId: patientId });
    if (!patient) throw ApiError.notFound("Patient not found");

    // Create a consent record.
    const consent = await PatientConsent.create({
      patientId,
      grantedToType: "caregiver",
      grantedToId: req.user._id,
      purpose,
      scope: authorisedFields.map((f) => {
        const m = { medications: "prescriptions", schedules: "records", status_notes: "records", photos: "photos", vitals: "records" };
        return m[f] || "records";
      }),
      expiresAt: new Date(expiresAt),
    });

    const cg = await Caregiver.create({
      userId: req.user._id,
      patientId,
      relation,
      authorisedFields,
      consentId: consent._id,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "caregiver.access.create",
      targetType: "caregiver",
      targetId: cg._id,
      meta: { patientId, consentId: consent._id },
    });

    res.status(201).json({ success: true, caregiver: cg, consent });
  } catch (err) {
    next(err);
  }
};

export const revokeCaregiver = async (req, res, next) => {
  try {
    const cg = await Caregiver.findById(req.params.id);
    if (!cg) throw ApiError.notFound("Caregiver not found");

    // Only the patient or super admin may revoke.
    if (req.user.role !== "super_admin" && String(cg.patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("Only the patient may revoke caregiver access");
    }

    cg.status = "revoked";
    await cg.save();

    await PatientConsent.findByIdAndUpdate(cg.consentId, {
      status: "revoked",
      revokedAt: new Date(),
      revokedBy: req.user._id,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "caregiver.access.revoke",
      targetType: "caregiver",
      targetId: cg._id,
      meta: { consentId: cg.consentId },
    });

    res.json({ success: true, message: "Caregiver access revoked" });
  } catch (err) {
    next(err);
  }
};

export const listPermissions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "caregiver") filter.grantedToId = req.user._id;
    else if (req.user.role === "patient") filter.patientId = req.user._id;
    const result = await paginate(PatientConsent, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};
