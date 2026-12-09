import { Patient } from "../models/Patient.js";
import { User } from "../models/User.js";
import { MedicalRecord } from "../models/MedicalRecord.js";
import { consentService } from "../services/consentService.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";

export const listPatients = async (req, res, next) => {
  try {
    // Only patients themselves, clinical staff and admins may list patients.
    const result = await paginate(Patient, {}, {
      page: req.query.page,
      limit: req.query.limit,
      populate: { path: "userId", select: "name email phone" },
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getPatient = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.params.id).populate("userId", "name email phone");
    if (!patient) throw ApiError.notFound("Patient not found");
    res.json({ success: true, patient });
  } catch (err) {
    next(err);
  }
};

export const updatePatient = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) throw ApiError.notFound("Patient not found");
    // Only the patient themselves or an admin may edit the profile.
    if (String(patient.userId) !== String(req.user._id) && req.user.role !== "patient") {
      if (!["super_admin", "hospital_admin"].includes(req.user.role)) {
        throw ApiError.forbidden("Not allowed to edit this patient");
      }
    }
    Object.assign(patient, req.body);
    await patient.save();
    res.json({ success: true, patient });
  } catch (err) {
    next(err);
  }
};

export const getPatientRecords = async (req, res, next) => {
  try {
    const patient = await Patient.findById(req.params.id);
    if (!patient) throw ApiError.notFound("Patient not found");

    // Consent gate: staff need an active consent to read medical records.
    if (req.user.role !== "patient" || String(patient.userId) !== String(req.user._id)) {
      await consentService.assertAccess({
        requester: req.user,
        patientId: patient.userId,
        scope: "records",
      });
    }

    const records = await MedicalRecord.find({ patientId: patient.userId }).sort("-createdAt");
    res.json({ success: true, items: records });
  } catch (err) {
    next(err);
  }
};

export const getMyProfile = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    res.json({ success: true, patient });
  } catch (err) {
    next(err);
  }
};

export const upsertMyProfile = async (req, res, next) => {
  try {
    let patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) patient = new Patient({ userId: req.user._id });
    Object.assign(patient, req.body);
    await patient.save();
    res.json({ success: true, patient });
  } catch (err) {
    next(err);
  }
};
