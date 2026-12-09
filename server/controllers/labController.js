import { LabOrder } from "../models/LabOrder.js";
import { LabResult } from "../models/LabResult.js";
import { Notification } from "../models/Notification.js";
import { consentService } from "../services/consentService.js";
import { assertOwnHospital } from "../middleware/hospitalScope.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listOrders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    if (req.user.role === "patient") filter.patientId = req.user._id;
    if (req.query.status) filter.status = req.query.status;

    const result = await paginate(LabOrder, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getOrder = async (req, res, next) => {
  try {
    const order = await LabOrder.findById(req.params.id);
    if (!order) throw ApiError.notFound("Lab order not found");
    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
};

export const createOrder = async (req, res, next) => {
  try {
    assertOwnHospital(req, req.body.hospitalId);
    await consentService.assertAccess({
      requester: req.user,
      patientId: req.body.patientId,
      scope: "lab_results",
    });

    const order = await LabOrder.create({ ...req.body, orderedBy: req.user._id });
    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "lab.order",
      targetType: "lab_order",
      targetId: order._id,
      meta: { patientId: order.patientId },
    });
    res.status(201).json({ success: true, order });
  } catch (err) {
    next(err);
  }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const order = await LabOrder.findById(req.params.id);
    if (!order) throw ApiError.notFound("Lab order not found");
    assertOwnHospital(req, order.hospitalId);
    order.status = req.body.status || order.status;
    await order.save();
    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
};

export const listResults = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    if (req.user.role === "patient") filter.patientId = req.user._id;
    const result = await paginate(LabResult, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getResult = async (req, res, next) => {
  try {
    const result = await LabResult.findById(req.params.id);
    if (!result) throw ApiError.notFound("Lab result not found");
    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
};

export const uploadResult = async (req, res, next) => {
  try {
    const order = await LabOrder.findById(req.body.labOrderId);
    if (!order) throw ApiError.notFound("Lab order not found");
    assertOwnHospital(req, order.hospitalId);

    const existing = await LabResult.findOne({ labOrderId: order._id });
    if (existing) throw ApiError.conflict("Result already exists for this order");

    const result = await LabResult.create({
      labOrderId: order._id,
      patientId: order.patientId,
      hospitalId: order.hospitalId,
      resultFileUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
      resultData: req.body.resultData,
      verifiedBy: req.user._id,
      verifiedAt: new Date(),
      status: "verified",
    });

    order.status = "completed";
    await order.save();

    await Notification.create({
      userId: order.patientId,
      type: "lab.result",
      title: "Lab result ready",
      message: `Result for ${order.testName} is available.`,
      link: `/app/patient`,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "lab.result.upload",
      targetType: "lab_result",
      targetId: result._id,
      meta: { patientId: order.patientId },
    });

    res.status(201).json({ success: true, result });
  } catch (err) {
    next(err);
  }
};

export const reviewResult = async (req, res, next) => {
  try {
    const result = await LabResult.findById(req.params.id);
    if (!result) throw ApiError.notFound("Lab result not found");
    result.status = "reviewed";
    result.doctorReviewedBy = req.user._id;
    result.doctorReviewedAt = new Date();
    await result.save();
    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
};
