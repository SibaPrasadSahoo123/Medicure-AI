import { Prescription } from "../models/Prescription.js";
import { PrescriptionItem } from "../models/PrescriptionItem.js";
import { consentService } from "../services/consentService.js";
import { assertOwnHospital } from "../middleware/hospitalScope.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listPrescriptions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patientId = req.user._id;
    else if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    if (req.query.status) filter.status = req.query.status;

    const result = await paginate(Prescription, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getPrescription = async (req, res, next) => {
  try {
    const rx = await Prescription.findById(req.params.id);
    if (!rx) throw ApiError.notFound("Prescription not found");
    const items = await PrescriptionItem.find({ prescriptionId: rx._id });
    res.json({ success: true, prescription: rx, items });
  } catch (err) {
    next(err);
  }
};

export const createPrescription = async (req, res, next) => {
  try {
    assertOwnHospital(req, req.body.hospitalId);
    await consentService.assertAccess({
      requester: req.user,
      patientId: req.body.patientId,
      scope: "records",
    });

    const { items, ...rxData } = req.body;
    const rx = await Prescription.create({ ...rxData, doctorId: req.user._id, status: "created" });
    await PrescriptionItem.insertMany(
      items.map((it) => ({ ...it, prescriptionId: rx._id }))
    );

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "prescription.create",
      targetType: "prescription",
      targetId: rx._id,
      meta: { patientId: rx.patientId },
    });

    res.status(201).json({ success: true, prescription: rx });
  } catch (err) {
    next(err);
  }
};

export const approvePrescription = async (req, res, next) => {
  try {
    const rx = await Prescription.findById(req.params.id);
    if (!rx) throw ApiError.notFound("Prescription not found");
    if (String(rx.doctorId) !== String(req.user._id) && req.user.role === "doctor")
      throw ApiError.forbidden("Only the prescribing doctor may approve");

    rx.status = "approved";
    rx.approvedBy = req.user._id;
    rx.approvedAt = new Date();
    await rx.save();

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "prescription.approve",
      targetType: "prescription",
      targetId: rx._id,
    });

    res.json({ success: true, prescription: rx });
  } catch (err) {
    next(err);
  }
};
