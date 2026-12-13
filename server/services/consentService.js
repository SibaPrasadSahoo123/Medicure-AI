import { PatientConsent } from "../models/PatientConsent.js";
import { Caregiver }      from "../models/Caregiver.js";
import { Reminder }       from "../models/Reminder.js";
import { ApiError }       from "../utils/ApiError.js";

export const consentService = {
  async assertAccess({ requester, patientId, scope }) {
    if (!requester) throw ApiError.unauthorized();
    if (String(requester._id) === String(patientId)) return true;
    if (requester.role === "super_admin") return true;

    const now = new Date();
    const consent = await PatientConsent.findOne({
      patientId,
      status:    "active",
      expiresAt: { $gt: now },
      scope:     scope,
      $or: [
        { hospitalId:  requester.hospitalId },
        { grantedToId: requester._id, grantedToType: requesterRoleToType(requester.role) },
      ],
    });

    if (!consent) {
      throw ApiError.forbidden(`No active consent authorises access to this patient's ${scope}`);
    }
    return consent;
  },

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

    const now = new Date();
    consent.status    = "revoked";
    consent.revokedAt = now;
    consent.revokedBy = revokedBy;
    await consent.save();

    // Immediately stop all linked caregivers and reminders (8.5)
    await Caregiver.updateMany(
      { consentId, status: "active" },
      { status: "revoked", revokedAt: now }
    );
    await Reminder.updateMany(
      { consentId, status: "active" },
      { status: "auto_stopped", autoStoppedReason: "Consent revoked by patient", autoStoppedAt: now }
    );

    return consent;
  },
};

function requesterRoleToType(role) {
  switch (role) {
    case "doctor":
    case "nurse":      return "doctor";
    case "lab_staff":  return "lab";
    case "pharmacist": return "pharmacy";
    case "caregiver":  return "caregiver";
    default:           return role;
  }
}
