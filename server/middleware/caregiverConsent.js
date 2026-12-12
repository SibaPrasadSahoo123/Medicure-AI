import { Caregiver }      from "../models/Caregiver.js";
import { PatientConsent } from "../models/PatientConsent.js";
import { Reminder }       from "../models/Reminder.js";
import { ApiError }       from "../utils/ApiError.js";
import { auditService }   from "../services/auditService.js";

export async function loadActiveCg(userId) {
  const cg = await Caregiver.findOne({ userId, status: "active" });
  if (!cg) {
    const err = ApiError.notFound("NO_CAREGIVER_ACCESS");
    err.code = "NO_CAREGIVER_ACCESS";
    throw err;
  }

  const consent = await PatientConsent.findById(cg.consentId);
  if (!consent) {
    const err = ApiError.forbidden("CONSENT_MISSING");
    err.code = "CONSENT_MISSING";
    throw err;
  }

  const now = new Date();

  if (consent.status === "active" && consent.expiresAt < now) {
    consent.status = "expired";
    await consent.save();
    cg.status    = "expired";
    cg.revokedAt = now;
    await cg.save();
    await Reminder.updateMany(
      { consentId: cg.consentId, status: "active" },
      { status: "auto_stopped", autoStoppedReason: "Consent expired", autoStoppedAt: now }
    );
    await auditService.log({
      actorId: cg.userId, actorRole: "caregiver",
      action: "consent.auto_expired", targetType: "consent", targetId: consent._id,
      meta: { expiresAt: consent.expiresAt },
    });
    const err = ApiError.forbidden("CONSENT_EXPIRED");
    err.code = "CONSENT_EXPIRED";
    throw err;
  }

  if (consent.status === "revoked") {
    const err = ApiError.forbidden("CONSENT_REVOKED");
    err.code = "CONSENT_REVOKED";
    throw err;
  }

  if (consent.status !== "active") {
    throw ApiError.forbidden("Your access consent is no longer active");
  }

  return { cg, consent };
}

export function requireCaregiverField(field) {
  return async (req, _res, next) => {
    try {
      const ctx = await loadActiveCg(req.user._id);
      if (field && !ctx.cg.authorisedFields.includes(field)) {
        throw ApiError.forbidden(
          `You are not authorised to access "${field}" for this patient. Ask the patient to update your permissions.`
        );
      }
      req.caregiverContext = ctx;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireCaregiverAccess = requireCaregiverField(null);
