import { Consultation } from "../models/Consultation.js";
import { Appointment } from "../models/Appointment.js";
import { consentService } from "../services/consentService.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listConsultations = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patientId = req.user._id;
    else if (req.user.role === "doctor") filter.doctorId = req.user._id;
    else if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;

    const result = await paginate(Consultation, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getConsultation = async (req, res, next) => {
  try {
    const consult = await Consultation.findById(req.params.id);
    if (!consult) throw ApiError.notFound("Consultation not found");
    res.json({ success: true, consultation: consult });
  } catch (err) {
    next(err);
  }
};

export const createConsultation = async (req, res, next) => {
  try {
    const appt = await Appointment.findById(req.body.appointmentId);
    if (!appt) throw ApiError.notFound("Appointment not found");
    if (String(appt.doctorId) !== String(req.user._id) && req.user.role === "doctor")
      throw ApiError.forbidden("You are not the assigned doctor");

    // Consent gate to access the patient's records during consultation.
    await consentService.assertAccess({
      requester: req.user,
      patientId: req.body.patientId,
      scope: "records",
    });

    const consult = await Consultation.create({ ...req.body, doctorId: req.user._id });

    // Mark appointment as in consultation / completed.
    if (consult.status === "completed") {
      appt.status = "completed";
    } else {
      appt.status = "in_consultation";
    }
    await appt.save();

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "consultation.create",
      targetType: "consultation",
      targetId: consult._id,
      meta: { patientId: consult.patientId },
    });

    res.status(201).json({ success: true, consultation: consult });
  } catch (err) {
    next(err);
  }
};

export const updateConsultation = async (req, res, next) => {
  try {
    const consult = await Consultation.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!consult) throw ApiError.notFound("Consultation not found");
    res.json({ success: true, consultation: consult });
  } catch (err) {
    next(err);
  }
};
