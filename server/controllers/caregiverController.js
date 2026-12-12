import { Caregiver }      from "../models/Caregiver.js";
import { PatientConsent } from "../models/PatientConsent.js";
import { User }           from "../models/User.js";
import { Patient }        from "../models/Patient.js";
import { Notification }   from "../models/Notification.js";
import { ApiError }       from "../utils/ApiError.js";
import { paginate }       from "../utils/paginate.js";
import { auditService }   from "../services/auditService.js";
import { consentService } from "../services/consentService.js";

const FIELD_TO_SCOPE = {
  medications:  "prescriptions",
  schedules:    "records",
  status_notes: "records",
  photos:       "photos",
  vitals:       "records",
};

function buildScope(fields = []) {
  const s = new Set(fields.map(f => FIELD_TO_SCOPE[f] ?? "records"));
  return s.size ? [...s] : ["records"];
}

export const listCaregivers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient")   filter.patientId = req.user._id;
    if (req.user.role === "caregiver") filter.userId    = req.user._id;
    const result = await paginate(Caregiver, filter, {
      page: req.query.page, limit: req.query.limit,
      populate: [
        { path: "userId",    select: "name email phone" },
        { path: "consentId", select: "scope expiresAt status purpose" },
      ],
    });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const getCaregiver = async (req, res, next) => {
  try {
    const cg = await Caregiver.findById(req.params.id)
      .populate("userId", "name email phone")
      .populate("consentId", "scope expiresAt status purpose");
    if (!cg) throw ApiError.notFound("Caregiver not found");
    res.json({ success: true, caregiver: cg });
  } catch (err) { next(err); }
};

export const createCaregiver = async (req, res, next) => {
  try {
    const { patientId, relation, authorisedFields, purpose, expiresAt } = req.body;
    const patient = await Patient.findOne({ userId: patientId });
    if (!patient) throw ApiError.notFound("Patient not found");

    const existing = await Caregiver.findOne({ userId: req.user._id, patientId, status: "active" });
    if (existing) throw ApiError.conflict("You already have active access to this patient");

    const consent = await PatientConsent.create({
      patientId,
      grantedToType: "caregiver",
      grantedToId:   req.user._id,
      purpose:       purpose ?? "Caregiver access",
      scope:         buildScope(authorisedFields),
      expiresAt:     new Date(expiresAt),
    });

    const cg = await Caregiver.create({
      userId: req.user._id, patientId,
      relation: relation ?? "",
      authorisedFields: authorisedFields ?? [],
      consentId: consent._id,
    });

    const cgUser = await User.findById(req.user._id).select("name email");
    await Notification.create({
      userId: patientId, type: "caregiver.access.requested",
      title: "New caregiver access registered",
      message: `${cgUser.name} (${cgUser.email}) registered as your caregiver. Review and revoke from Consents if needed.`,
      link: "/app/patient/consents",
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.access.create", targetType: "caregiver", targetId: cg._id,
      meta: { patientId, authorisedFields },
    });

    res.status(201).json({ success: true, caregiver: cg, consent });
  } catch (err) { next(err); }
};

export const inviteCaregiver = async (req, res, next) => {
  try {
    if (req.user.role !== "patient") throw ApiError.forbidden("Only patients may invite caregivers");
    const { caregiverEmail, relation, authorisedFields, purpose, expiresAt } = req.body;

    const cgUser = await User.findOne({ email: caregiverEmail.toLowerCase().trim() });
    if (!cgUser)                     throw ApiError.notFound("No account found with that email address");
    if (cgUser.role !== "caregiver") throw ApiError.badRequest("That account is not a caregiver account");

    const existing = await Caregiver.findOne({ userId: cgUser._id, patientId: req.user._id, status: "active" });
    if (existing) throw ApiError.conflict("This caregiver already has active access");

    const consent = await PatientConsent.create({
      patientId:     req.user._id,
      grantedToType: "caregiver",
      grantedToId:   cgUser._id,
      purpose:       purpose ?? "Patient-invited caregiver access",
      scope:         buildScope(authorisedFields),
      expiresAt:     new Date(expiresAt),
    });

    const cg = await Caregiver.create({
      userId: cgUser._id, patientId: req.user._id,
      relation: relation ?? "",
      inviteEmail: caregiverEmail.toLowerCase().trim(),
      authorisedFields: authorisedFields ?? [],
      consentId: consent._id,
    });

    const ptUser = await User.findById(req.user._id).select("name");
    await Notification.create({
      userId: cgUser._id, type: "caregiver.invite",
      title: "A patient has invited you as caregiver",
      message: `${ptUser.name} granted you caregiver access. Fields: ${(authorisedFields ?? []).join(", ") || "none set"}.`,
      link: "/app/caregiver",
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.invite", targetType: "caregiver", targetId: cg._id,
      meta: { caregiverEmail, authorisedFields },
    });

    res.status(201).json({ success: true, caregiver: cg, consent });
  } catch (err) { next(err); }
};

export const revokeCaregiver = async (req, res, next) => {
  try {
    const cg = await Caregiver.findById(req.params.id);
    if (!cg) throw ApiError.notFound("Caregiver not found");
    const isPatient    = req.user.role === "patient" && String(cg.patientId) === String(req.user._id);
    const isSuperAdmin = req.user.role === "super_admin";
    if (!isPatient && !isSuperAdmin) throw ApiError.forbidden("Only the patient may revoke caregiver access");

    await consentService.revoke(cg.consentId, req.user._id);
    cg.status    = "revoked";
    cg.revokedAt = new Date();
    await cg.save();

    await Notification.create({
      userId: cg.userId, type: "caregiver.access.revoked",
      title: "Your caregiver access has been revoked",
      message: "The patient revoked your access. All linked reminders have been stopped.",
      link: "/app/caregiver/permissions",
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.access.revoke", targetType: "caregiver", targetId: cg._id,
      meta: { consentId: cg.consentId },
    });

    res.json({ success: true, message: "Caregiver access revoked immediately. All reminders stopped." });
  } catch (err) { next(err); }
};

export const extendConsent = async (req, res, next) => {
  try {
    const cg = await Caregiver.findById(req.params.id);
    if (!cg) throw ApiError.notFound("Caregiver not found");
    const isPatient = req.user.role === "patient" && String(cg.patientId) === String(req.user._id);
    if (!isPatient) throw ApiError.forbidden("Only the patient may extend caregiver consent");

    const newDate = new Date(req.body.newExpiresAt);
    if (newDate <= new Date()) throw ApiError.badRequest("newExpiresAt must be in the future");

    const consent = await PatientConsent.findByIdAndUpdate(
      cg.consentId, { expiresAt: newDate, status: "active" }, { new: true }
    );

    if (cg.status === "expired") {
      cg.status    = "active";
      cg.revokedAt = undefined;
      await cg.save();
    }

    await Notification.create({
      userId: cg.userId, type: "caregiver.consent.extended",
      title: "Your caregiver access has been extended",
      message: `Access now expires on ${newDate.toLocaleDateString()}.`,
      link: "/app/caregiver/permissions",
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.consent.extend", targetType: "consent", targetId: consent._id,
      meta: { newExpiresAt: newDate },
    });

    res.json({ success: true, consent });
  } catch (err) { next(err); }
};
