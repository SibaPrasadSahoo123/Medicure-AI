/**
 * Medicure AI — Commission Settings & Allocation Controller
 * ==========================================================
 * Super Admin can:
 *   GET  /api/commissions/settings          — list all rules
 *   GET  /api/commissions/settings/:id      — single rule
 *   POST /api/commissions/settings          — create rule
 *   PUT  /api/commissions/settings/:id      — replace rule
 *
 * Super Admin + Hospital Admin can:
 *   GET  /api/commissions/allocations       — list allocations (hospital-scoped for HA)
 *   GET  /api/commissions/summary           — aggregate summary
 *
 * All routes are protected by the existing `protect` middleware and
 * role guards defined in commissionRoutes.js.
 */

import { CommissionSettings }  from "../models/CommissionSettings.js";
import { CommissionAllocation } from "../models/CommissionAllocation.js";
import { commissionService }   from "../services/commissionService.js";
import { ApiError }            from "../utils/ApiError.js";
import { paginate }            from "../utils/paginate.js";
import { auditService }        from "../services/auditService.js";

// ── Settings ──────────────────────────────────────────────────────────────

export const listSettings = async (req, res, next) => {
  try {
    const rules = await CommissionSettings.find().sort({ hospitalId: 1 }).lean();
    res.json({ success: true, items: rules, total: rules.length });
  } catch (err) {
    next(err);
  }
};

export const getSetting = async (req, res, next) => {
  try {
    const rule = await CommissionSettings.findById(req.params.id).lean();
    if (!rule) throw ApiError.notFound("Commission rule not found.");
    res.json({ success: true, rule });
  } catch (err) {
    next(err);
  }
};

export const createSetting = async (req, res, next) => {
  try {
    const { hospitalId, platformPct, hospitalPct, doctorPct, notes, routeEnabled } = req.body;

    // Validate sum (pre-validate also checks this, but surface it cleanly).
    const sum = Number(platformPct || 0) + Number(hospitalPct || 0) + Number(doctorPct || 0);
    if (Math.round(sum) !== 100) {
      throw ApiError.badRequest(
        `Percentages must sum to 100 (got ${sum.toFixed(2)}%). ` +
        `Adjust platformPct (${platformPct}), hospitalPct (${hospitalPct}), doctorPct (${doctorPct}).`
      );
    }

    const rule = await CommissionSettings.create({
      hospitalId: hospitalId || null,
      platformPct: Number(platformPct),
      hospitalPct: Number(hospitalPct),
      doctorPct:   Number(doctorPct),
      notes,
      routeEnabled: Boolean(routeEnabled),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "commission.settings.create", targetType: "commission_settings",
      targetId: rule._id, meta: { hospitalId, platformPct, hospitalPct, doctorPct },
    });

    res.status(201).json({ success: true, rule });
  } catch (err) {
    next(err);
  }
};

export const updateSetting = async (req, res, next) => {
  try {
    const { platformPct, hospitalPct, doctorPct, notes, routeEnabled } = req.body;

    const sum = Number(platformPct || 0) + Number(hospitalPct || 0) + Number(doctorPct || 0);
    if (Math.round(sum) !== 100) {
      throw ApiError.badRequest(
        `Percentages must sum to 100 (got ${sum.toFixed(2)}%).`
      );
    }

    const rule = await CommissionSettings.findByIdAndUpdate(
      req.params.id,
      {
        platformPct: Number(platformPct),
        hospitalPct: Number(hospitalPct),
        doctorPct:   Number(doctorPct),
        notes,
        routeEnabled: Boolean(routeEnabled),
        updatedBy: req.user._id,
        effectiveFrom: new Date(),
      },
      { new: true, runValidators: true }
    );
    if (!rule) throw ApiError.notFound("Commission rule not found.");

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "commission.settings.update", targetType: "commission_settings",
      targetId: rule._id, meta: { platformPct, hospitalPct, doctorPct },
    });

    res.json({ success: true, rule });
  } catch (err) {
    next(err);
  }
};

// ── Allocations ───────────────────────────────────────────────────────────

export const listAllocations = async (req, res, next) => {
  try {
    const filter = {};

    // Hospital admins see only their hospital's allocations.
    if (req.user.role === "hospital_admin") {
      filter.hospitalId = req.user.hospitalId;
    } else if (req.user.role === "doctor") {
      filter.doctorId = req.user._id;
    } else if (req.user.role !== "super_admin") {
      throw ApiError.forbidden("Not authorised to view commission allocations.");
    }

    // Optional filters from query string.
    if (req.query.hospitalId && req.user.role === "super_admin") filter.hospitalId = req.query.hospitalId;
    if (req.query.doctorId)   filter.doctorId   = req.query.doctorId;
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to)   filter.createdAt.$lte = new Date(req.query.to);
    }

    const result = await paginate(CommissionAllocation, filter, {
      page:  req.query.page,
      limit: req.query.limit,
      sort:  "-createdAt",
      populate: [
        { path: "patientId",  select: "name email" },
        { path: "doctorId",   select: "name" },
        { path: "hospitalId", select: "name" },
        { path: "paymentId",  select: "razorpayPaymentId receiptNumber status amount" },
      ],
    });

    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getSummary = async (req, res, next) => {
  try {
    let hospitalId;
    let doctorId;

    if (req.user.role === "hospital_admin") {
      hospitalId = req.user.hospitalId;
    } else if (req.user.role === "doctor") {
      doctorId = req.user._id;
    } else if (req.user.role !== "super_admin") {
      throw ApiError.forbidden("Not authorised.");
    }

    const summary = await commissionService.summary({
      hospitalId: req.query.hospitalId ?? hospitalId,
      doctorId:   req.query.doctorId   ?? doctorId,
      from:       req.query.from,
      to:         req.query.to,
    });

    res.json({ success: true, summary });
  } catch (err) {
    next(err);
  }
};
