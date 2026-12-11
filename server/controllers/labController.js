import { LabOrder } from "../models/LabOrder.js";
import { LabResult } from "../models/LabResult.js";
import { Notification } from "../models/Notification.js";
import { consentService } from "../services/consentService.js";
import { assertOwnHospital } from "../middleware/hospitalScope.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";
import { emitToUser } from "../config/socket.js";

// ── Orders ────────────────────────────────────────────────────────────────────

export const listOrders = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    if (req.user.role === "patient") filter.patientId = req.user._id;
    if (req.query.status) filter.status = req.query.status;

    // Case-insensitive substring search on testName / testCode
    if (req.query.search) {
      const regex = { $regex: req.query.search, $options: "i" };
      filter.$or = [{ testName: regex }, { testCode: regex }];
    }

    const result = await paginate(LabOrder, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
      populate: [
        { path: "patientId", select: "name email" },
        { path: "doctorId", select: "name" },
      ],
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getOrder = async (req, res, next) => {
  try {
    const order = await LabOrder.findById(req.params.id)
      .populate("patientId", "name email")
      .populate("doctorId", "name");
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

// ── Results ───────────────────────────────────────────────────────────────────

export const listResults = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    if (req.user.role === "patient") filter.patientId = req.user._id;
    if (req.query.status) filter.status = req.query.status;

    const result = await paginate(LabResult, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
      populate: [
        { path: "labOrderId", select: "testName testCode priority" },
        { path: "patientId", select: "name email" },
        { path: "verifiedBy", select: "name" },
      ],
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getResult = async (req, res, next) => {
  try {
    const result = await LabResult.findById(req.params.id)
      .populate("labOrderId", "testName testCode priority doctorId patientId")
      .populate("patientId", "name email")
      .populate("verifiedBy", "name");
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

    // ── Notify patient via DB record + real-time socket ──────────────────────
    await Notification.create({
      userId: order.patientId,
      type: "lab.result",
      title: "Lab result ready",
      message: `Result for ${order.testName} is available.`,
      link: `/app/patient`,
    });
    emitToUser(String(order.patientId), "lab.result", {
      orderId: String(order._id),
      testName: order.testName,
      resultId: String(result._id),
      message: `Your result for ${order.testName} is ready.`,
    });

    // ── Notify ordering doctor via DB record + real-time socket ──────────────
    if (order.doctorId) {
      await Notification.create({
        userId: order.doctorId,
        type: "lab.result.ready",
        title: "Lab result ready for review",
        message: `${order.testName} result has been verified and is awaiting your review.`,
        link: `/app/doctor`,
      });
      emitToUser(String(order.doctorId), "lab.result.ready", {
        orderId: String(order._id),
        testName: order.testName,
        resultId: String(result._id),
        patientId: String(order.patientId),
        message: `${order.testName} result is ready for your review.`,
      });
    }

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "lab.result.upload",
      targetType: "lab_result",
      targetId: result._id,
      meta: { patientId: order.patientId, doctorId: order.doctorId },
    });

    res.status(201).json({ success: true, result });
  } catch (err) {
    next(err);
  }
};

/**
 * Mark a verified result as sent_to_doctor and fire real-time event.
 * Called by lab_staff after upload when they want an explicit "send" action.
 */
export const sendToDoctor = async (req, res, next) => {
  try {
    const result = await LabResult.findById(req.params.id).populate(
      "labOrderId",
      "testName doctorId patientId"
    );
    if (!result) throw ApiError.notFound("Lab result not found");
    if (result.status !== "verified") {
      throw ApiError.badRequest("Only verified results can be sent to a doctor");
    }
    assertOwnHospital(req, result.hospitalId);

    result.status = "sent_to_doctor";
    await result.save();

    const order = result.labOrderId;
    const testName = order?.testName ?? "Lab test";
    const doctorId = order?.doctorId;
    const patientId = result.patientId;

    if (doctorId) {
      await Notification.create({
        userId: doctorId,
        type: "lab.result.ready",
        title: "Lab result sent for review",
        message: `${testName} result has been sent to you for review.`,
        link: `/app/doctor`,
      });
      emitToUser(String(doctorId), "lab.result.ready", {
        resultId: String(result._id),
        testName,
        patientId: String(patientId),
        message: `${testName} result has been sent to you.`,
      });
    }

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "lab.result.sent_to_doctor",
      targetType: "lab_result",
      targetId: result._id,
      meta: { doctorId, patientId },
    });

    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
};

export const reviewResult = async (req, res, next) => {
  try {
    const result = await LabResult.findById(req.params.id).populate(
      "labOrderId",
      "testName patientId"
    );
    if (!result) throw ApiError.notFound("Lab result not found");
    result.status = "reviewed";
    result.doctorReviewedBy = req.user._id;
    result.doctorReviewedAt = new Date();
    await result.save();

    // Notify patient that the doctor has reviewed their result
    const order = result.labOrderId;
    const testName = order?.testName ?? "Lab test";
    const patientId = result.patientId;

    await Notification.create({
      userId: patientId,
      type: "lab.result.reviewed",
      title: "Doctor reviewed your lab result",
      message: `Your ${testName} result has been reviewed by your doctor.`,
      link: `/app/patient`,
    });
    emitToUser(String(patientId), "lab.result.reviewed", {
      resultId: String(result._id),
      testName,
      message: `Your ${testName} result has been reviewed.`,
    });

    res.json({ success: true, result });
  } catch (err) {
    next(err);
  }
};
