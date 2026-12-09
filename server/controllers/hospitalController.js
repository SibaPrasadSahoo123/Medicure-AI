import { Hospital } from "../models/Hospital.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listHospitals = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const result = await paginate(Hospital, filter, {
      page: req.query.page,
      limit: req.query.limit,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) throw ApiError.notFound("Hospital not found");
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

export const createHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.create({
      ...req.body,
      superAdminId: req.user?._id,
      status: req.body.status || "pending",
    });
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "hospital.create",
      targetType: "hospital",
      targetId: hospital._id,
      meta: { name: hospital.name },
    });
    res.status(201).json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

export const updateHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!hospital) throw ApiError.notFound("Hospital not found");
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "hospital.update",
      targetType: "hospital",
      targetId: hospital._id,
    });
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

export const approveHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) throw ApiError.notFound("Hospital not found");
    hospital.status = "approved";
    await hospital.save();
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "hospital.approve",
      targetType: "hospital",
      targetId: hospital._id,
    });
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

export const rejectHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) throw ApiError.notFound("Hospital not found");
    hospital.status = "rejected";
    await hospital.save();
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "hospital.reject",
      targetType: "hospital",
      targetId: hospital._id,
    });
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

export const deleteHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findByIdAndDelete(req.params.id);
    if (!hospital) throw ApiError.notFound("Hospital not found");
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "hospital.delete",
      targetType: "hospital",
      targetId: req.params.id,
    });
    res.json({ success: true, message: "Hospital deleted" });
  } catch (err) {
    next(err);
  }
};
