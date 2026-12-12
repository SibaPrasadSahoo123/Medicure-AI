import { PatientConsent } from "../models/PatientConsent.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";
import { consentService } from "../services/consentService.js";

export const listConsents = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patientId = req.user._id;
    else if (req.user.role === "caregiver") filter.grantedToId = req.user._id;
    else if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;

    if (req.query.status) filter.status = req.query.status;

    const result = await paginate(PatientConsent, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
      populate: [
        { path: "hospitalId", select: "name" },
        { path: "grantedToId", select: "name email" },
      ],
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getConsent = async (req, res, next) => {
  try {
    const consent = await PatientConsent.findById(req.params.id);
    if (!consent) throw ApiError.notFound("Consent not found");
    res.json({ success: true, consent });
  } catch (err) {
    next(err);
  }
};

export const grantConsent = async (req, res, next) => {
  try {
    const patientId = req.user.role === "patient" ? req.user._id : req.body.patientId;
    if (!patientId) throw ApiError.badRequest("patientId is required");
    if (req.user.role === "patient" && String(patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("You can only grant consent for yourself");
    }

    const consent = await PatientConsent.create({
      ...req.body,
      patientId,
      status: "active",
      grantedAt: new Date(),
      expiresAt: new Date(req.body.expiresAt),
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "consent.grant",
      targetType: "consent",
      targetId: consent._id,
      meta: { grantedToType: consent.grantedToType, scope: consent.scope },
    });

    res.status(201).json({ success: true, consent });
  } catch (err) {
    next(err);
  }
};

export const revokeConsent = async (req, res, next) => {
  try {
    const consent = await consentService.revoke(req.params.id, req.user._id);
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "consent.revoke",
      targetType: "consent",
      targetId: consent._id,
    });
    res.json({ success: true, consent });
  } catch (err) {
    next(err);
  }
};
