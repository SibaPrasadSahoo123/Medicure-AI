import { PatientConsent } from "../models/PatientConsent.js";
import { ApiError } from "../utils/ApiError.js";

/**
 * Check whether a requesting user has an active, non-expired consent to access
 * a given patient's data for a scope. Throws 403 if not.
 *
 * Patients always have access to their own data.
 * Super admins are not subject to consent (but should not access PHI directly).
 */
export const consentService = {
  async assertAccess({ requester, patientId, scope }) {
    if (!requester) throw ApiError.unauthorized();
    if (String(requester._id) === String(patientId)) return true;
    if (requester.role === "super_admin") return true;

    const now = new Date();
    const consent = await PatientConsent.findOne({
      patientId,
      status: "active",
      expiresAt: { $gt: now },
      scope: scope,
      $or: [
        { hospitalId: requester.hospitalId },
        { grantedToId: requester._id, grantedToType: requesterRoleToType(requester.role) },
      ],
    });

    if (!consent) {
      throw ApiError.forbidden(
        `No active consent authorises access to this patient's ${scope}`
      );
    }
    return consent;
  },

  /**
   * Expire consents whose expiry has passed (call periodically, or on access).
   */
  async expireDue() {
    const now = new Date();
    await PatientConsent.updateMany(
      { status: "active", expiresAt: { $lte: now } },
      { status: "expired" }
    );
  },

  async revoke(consentId, revokedBy) {
    const consent = await PatientConsent.findById(consentId);
    if (!consent) throw ApiError.notFound("Consent not found");
    consent.status = "revoked";
    consent.revokedAt = new Date();
    consent.revokedBy = revokedBy;
    await consent.save();
    return consent;
  },
};

function requesterRoleToType(role) {
  switch (role) {
    case "doctor":
    case "nurse":
      return "doctor";
    case "lab_staff":
      return "lab";
    case "pharmacist":
      return "pharmacy";
    case "caregiver":
      return "caregiver";
    default:
      return role;
  }
}
