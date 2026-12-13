import mongoose from "mongoose";
import { Medicine }          from "../models/Medicine.js";
import { Prescription }      from "../models/Prescription.js";
import { PrescriptionItem }  from "../models/PrescriptionItem.js";
import { Invoice }           from "../models/Invoice.js";
import { InvoiceItem }       from "../models/InvoiceItem.js";
import { DispensingRecord }  from "../models/DispensingRecord.js";
import { User }              from "../models/User.js";
import { assertOwnHospital, hospitalScopeFilter } from "../middleware/hospitalScope.js";
import { ApiError }          from "../utils/ApiError.js";
import { paginate }          from "../utils/paginate.js";
import { auditService }      from "../services/auditService.js";
import { notificationService } from "../services/notificationService.js";

// ─────────────────────────────────────────────────────────────────
//  7.1  Medicine Inventory CRUD
// ─────────────────────────────────────────────────────────────────

export const listMedicines = async (req, res, next) => {
  try {
    const filter = { ...hospitalScopeFilter(req) };

    // Search
    if (req.query.search) {
      const re = new RegExp(req.query.search, "i");
      filter.$or = [{ name: re }, { genericName: re }, { brandName: re }, { category: re }];
    }

    // Filters
    if (req.query.category)       filter.category = req.query.category;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive !== "false";
    if (req.query.requiresPrescription !== undefined)
      filter.requiresPrescription = req.query.requiresPrescription !== "false";

    // Low-stock filter
    if (req.query.lowStock === "true") {
      filter.$expr = { $lte: ["$stockQty", "$lowStockThreshold"] };
    }

    // Expired filter
    if (req.query.expired === "true") {
      filter.expiryDate = { $lte: new Date() };
    }

    // Sort
    const sortMap = {
      name:       "name",
      price:      "price",
      stock:      "stockQty",
      expiry:     "expiryDate",
      newest:     "-createdAt",
    };
    const sort = sortMap[req.query.sort] ?? "-createdAt";

    const result = await paginate(Medicine, filter, {
      page:  req.query.page,
      limit: req.query.limit,
      sort,
    });

    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const getMedicine = async (req, res, next) => {
  try {
    const med = await Medicine.findById(req.params.id);
    if (!med) throw ApiError.notFound("Medicine not found");
    assertOwnHospital(req, med.hospitalId);
    res.json({ success: true, medicine: med });
  } catch (err) { next(err); }
};

export const createMedicine = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) throw ApiError.badRequest("Not assigned to a hospital");

    // Prevent duplicate name in same hospital
    const exists = await Medicine.findOne({ hospitalId, name: req.body.name });
    if (exists) throw ApiError.conflict(`Medicine "${req.body.name}" already exists`);

    const med = await Medicine.create({ ...req.body, hospitalId });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.medicine.create",
      targetType: "medicine", targetId: med._id,
      hospitalId,
    });

    res.status(201).json({ success: true, medicine: med });
  } catch (err) { next(err); }
};

export const updateMedicine = async (req, res, next) => {
  try {
    const med = await Medicine.findById(req.params.id);
    if (!med) throw ApiError.notFound("Medicine not found");
    assertOwnHospital(req, med.hospitalId);

    Object.assign(med, req.body);
    await med.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.medicine.update",
      targetType: "medicine", targetId: med._id,
      hospitalId: med.hospitalId, meta: req.body,
    });

    res.json({ success: true, medicine: med });
  } catch (err) { next(err); }
};

export const deleteMedicine = async (req, res, next) => {
  try {
    const med = await Medicine.findById(req.params.id);
    if (!med) throw ApiError.notFound("Medicine not found");
    assertOwnHospital(req, med.hospitalId);

    await med.deleteOne();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.medicine.delete",
      targetType: "medicine", targetId: req.params.id,
      hospitalId: med.hospitalId,
    });

    res.json({ success: true, message: "Medicine deleted" });
  } catch (err) { next(err); }
};

export const adjustStock = async (req, res, next) => {
  try {
    const med = await Medicine.findById(req.params.id);
    if (!med) throw ApiError.notFound("Medicine not found");
    assertOwnHospital(req, med.hospitalId);

    const newQty = med.stockQty + req.body.adjustment;
    if (newQty < 0) throw ApiError.badRequest("Stock cannot go below zero");

    med.stockQty = newQty;
    await med.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.medicine.stockAdjust",
      targetType: "medicine", targetId: med._id,
      hospitalId: med.hospitalId,
      meta: { adjustment: req.body.adjustment, reason: req.body.reason, newQty },
    });

    res.json({ success: true, medicine: med });
  } catch (err) { next(err); }
};

/** Dashboard stats aggregation */
export const getInventoryStats = async (req, res, next) => {
  try {
    const scopeFilter = hospitalScopeFilter(req);
    const now = new Date();

    const [
      totalMedicines,
      totalStock,
      lowStockCount,
      expiredCount,
      outOfStockCount,
    ] = await Promise.all([
      Medicine.countDocuments({ ...scopeFilter, isActive: true }),
      Medicine.aggregate([
        { $match: { ...scopeFilter, isActive: true } },
        { $group: { _id: null, total: { $sum: "$stockQty" } } },
      ]),
      Medicine.countDocuments({
        ...scopeFilter,
        isActive: true,
        $expr: { $and: [{ $gt: ["$stockQty", 0] }, { $lte: ["$stockQty", "$lowStockThreshold"] }] },
      }),
      Medicine.countDocuments({
        ...scopeFilter,
        isActive: true,
        expiryDate: { $lte: now, $ne: null },
      }),
      Medicine.countDocuments({ ...scopeFilter, isActive: true, stockQty: 0 }),
    ]);

    res.json({
      success: true,
      stats: {
        totalMedicines,
        totalStock: totalStock[0]?.total ?? 0,
        lowStockCount,
        expiredCount,
        outOfStockCount,
      },
    });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
//  7.2  Prescriptions + Line Items
// ─────────────────────────────────────────────────────────────────

/**
 * Lazy reconciliation: prescriptions whose items are ALL already dispensed
 * should never remain in "approved"/"partial" status. Such stale rows keep
 * appearing in the pharmacy queue and inflate the awaiting-dispensing count.
 * Safe to call on any pharmacy list/stats request — no-op when nothing is stale.
 */
async function reconcilePrescriptionStatuses(hospitalId) {
  try {
    const groups = await PrescriptionItem.aggregate([
      {
        $group: {
          _id: "$prescriptionId",
          total:     { $sum: 1 },
          dispensed: { $sum: { $cond: ["$isDispensed", 1, 0] } },
        },
      },
    ]);

    const scope = hospitalId ? { hospitalId } : {};

    // Fully dispensed → mark "dispensed"
    const completeIds = groups
      .filter(g => g.total > 0 && g.total === g.dispensed)
      .map(g => g._id);
    if (completeIds.length > 0) {
      await Prescription.updateMany(
        { ...scope, _id: { $in: completeIds }, status: { $in: ["approved", "partial"] } },
        { status: "dispensed" }
      );
    }

    // Approved/partial but has NO items at all → can never be dispensed;
    // return to "created" so it stops haunting the queue.
    const idsWithItems = groups.map(g => g._id);
    await Prescription.updateMany(
      { ...scope, status: { $in: ["approved", "partial"] }, _id: { $nin: idsWithItems } },
      { status: "created" }
    );
  } catch {
    // Non-fatal: reconciliation is best-effort hygiene.
  }
}

/** Distinct prescription ids that still have at least one pending (undispensed) item. */
async function prescriptionIdsWithPendingItems() {
  const rows = await PrescriptionItem.aggregate([
    { $match: { isDispensed: { $ne: true } } },
    { $group: { _id: "$prescriptionId" } },
  ]);
  return rows.map(r => r._id);
}

export const listPharmacyPrescriptions = async (req, res, next) => {
  try {
    // Heal stale approved/partial prescriptions whose items are fully dispensed.
    await reconcilePrescriptionStatuses(req.user.hospitalId);

    const filter = {};
    if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;

    // Filter by status — support comma-separated list (e.g. "approved,partial")
    // Default: ALL statuses (pharmacist needs to see the full picture)
    const VALID_STATUSES = ["created", "approved", "partial", "dispensed"];
    if (req.query.status) {
      const statuses = String(req.query.status)
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
      const ok = statuses.filter(s => VALID_STATUSES.includes(s));
      if (ok.length > 0) {
        filter.status = ok.length === 1 ? ok[0] : { $in: ok };

        // Queue-style queries (approved/partial only) must not include
        // prescriptions with no pending items — either fully dispensed
        // already, or created without any medicine items at all.
        const queueOnly =
          ok.length > 0 && ok.every(s => s === "approved" || s === "partial");
        if (queueOnly) {
          const pendingIds = await prescriptionIdsWithPendingItems();
          filter._id = { $in: pendingIds };
        }
      }
    }
    // No default filter — return everything for this hospital

    if (req.query.patientId) filter.patientId = req.query.patientId;

    // Search — supports:
    //   • patient name or email (regex, case-insensitive)
    //   • full patient ObjectId (24-hex)
    //   • Rx ID suffix (4+ hex chars, matched against prescription _id)
    if (req.query.search) {
      const q = String(req.query.search).trim();
      if (/^[0-9a-fA-F]{24}$/.test(q)) {
        filter.patientId = q;
      } else if (/^[0-9a-fA-F]{4,}$/.test(q)) {
        filter._id = { $regex: `${q}$`, $options: "i" };
      } else {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(escaped, "i");
        const users = await User.find({
          $or: [{ name: re }, { email: re }],
        }).select("_id");
        filter.patientId = { $in: users.map(u => u._id) };
      }
    }

    // Sort
    const sortMap = {
      newest: "-createdAt",
      oldest:  "createdAt",
    };
    const sort = sortMap[req.query.sort] ?? "-createdAt";

    const result = await paginate(Prescription, filter, {
      page:     req.query.page,
      limit:    req.query.limit,
      sort,
      populate: [
        { path: "patientId", select: "name email phone" },
        { path: "doctorId",  select: "name" },
      ],
    });

    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

/** Per-status prescription counts for this hospital (for filter badges). */
export const prescriptionStats = async (req, res, next) => {
  try {
    // Heal stale statuses first so the counts reflect reality.
    await reconcilePrescriptionStatuses(req.user.hospitalId);

    const scope = req.user.hospitalId ? { hospitalId: req.user.hospitalId } : {};
    const counts = await Prescription.aggregate([
      { $match: scope },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const stats = { total: 0, created: 0, approved: 0, partial: 0, dispensed: 0 };
    for (const c of counts) {
      if (c._id && c._id in stats) stats[c._id] = c.count;
      stats.total += c.count;
    }

    // Prescriptions truly waiting for the pharmacist: still approved/partial
    // AND with at least one undispensed item. Excludes fully dispensed rows
    // stuck in a stale status and item-less prescriptions that can never be
    // dispensed.
    const pendingIds = await prescriptionIdsWithPendingItems();
    stats.awaitingDispensing = await Prescription.countDocuments({
      ...scope,
      status: { $in: ["approved", "partial"] },
      ...(pendingIds.length > 0
        ? { _id: { $in: pendingIds } }
        : { _id: { $in: [] } }), // no pending items anywhere → zero awaiting
    });

    res.json({ success: true, stats });
  } catch (err) { next(err); }
};

export const getPharmacyPrescription = async (req, res, next) => {
  try {
    const rx = await Prescription.findById(req.params.id)
      .populate("patientId",   "name email phone")
      .populate("doctorId",    "name")
      .populate("approvedBy",  "name");

    if (!rx) throw ApiError.notFound("Prescription not found");
    assertOwnHospital(req, rx.hospitalId);

    const items = await PrescriptionItem.find({ prescriptionId: rx._id });
    res.json({ success: true, prescription: rx, items });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
//  7.3  Dispensing Flow
// ─────────────────────────────────────────────────────────────────

export const listDispensingRecords = async (req, res, next) => {
  try {
    const filter = { ...hospitalScopeFilter(req) };
    if (req.query.status)        filter.status = req.query.status;
    if (req.query.patientId)     filter.patientId = req.query.patientId;
    if (req.query.pharmacistId)  filter.pharmacistId = req.query.pharmacistId;
    if (req.query.prescriptionId) filter.prescriptionId = req.query.prescriptionId;

    // Date range
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to)   filter.createdAt.$lte = new Date(req.query.to);
    }

    // Medicine filter — matches any dispensed item by name (regex)
    if (req.query.medicine) {
      filter["items.medicineName"] = new RegExp(req.query.medicine, "i");
    }

    const result = await paginate(DispensingRecord, filter, {
      page:     req.query.page,
      limit:    req.query.limit,
      sort:     "-createdAt",
      populate: [
        { path: "patientId",    select: "name email" },
        { path: "pharmacistId", select: "name" },
        { path: "prescriptionId", select: "status createdAt" },
        { path: "invoiceId",    select: "invoiceNumber totalAmount status" },
      ],
    });

    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const getDispensingRecord = async (req, res, next) => {
  try {
    const record = await DispensingRecord.findById(req.params.id)
      .populate("patientId",    "name email phone")
      .populate("pharmacistId", "name")
      .populate("prescriptionId")
      .populate("invoiceId");

    if (!record) throw ApiError.notFound("Dispensing record not found");
    assertOwnHospital(req, record.hospitalId);
    res.json({ success: true, record });
  } catch (err) { next(err); }
};

/**
 * Full dispensing flow with:
 * - Prescription status validation
 * - Medicine availability + expiry check
 * - Stock deduction inside a transaction (falls back to non-transactional
 *   mode on standalone MongoDB, which does not support transactions)
 * - Invoice + InvoiceItem creation
 * - DispensingRecord creation
 * - Patient notification
 */
export const dispense = async (req, res, next) => {
  // Use a transaction when the deployment supports it (replica set /
  // sharded cluster). On a standalone MongoDB, transactional commands fail,
  // so detect support via the driver topology and fall back to sequential
  // writes guarded by the duplicate-dispensing check below.
  let session = null;
  try {
    const topology = mongoose.connection.client?.topology;
    const topologyType = topology?.description?.type ?? "Unknown";
    const txSupported = !["Single", "Unknown"].includes(topologyType);
    if (txSupported) {
      session = await mongoose.startSession();
      session.startTransaction();
    }
  } catch {
    // Any failure here means transactions are unavailable — run without one.
    if (session) { session.endSession(); session = null; }
  }

  const s = (op) => (session ? op.session(session) : op);
  const saveWithSession = async (doc) => (session ? doc.save({ session }) : doc.save());

  try {
    const { prescriptionId, items, notes } = req.body;

    // 1. Load & validate prescription
    const rx = await s(Prescription.findById(prescriptionId));
    if (!rx) throw ApiError.notFound("Prescription not found");
    assertOwnHospital(req, rx.hospitalId);

    // Duplicate-dispensing guard (before the status check, so a fully
    // dispensed prescription reports the clearer 409 conflict)
    const existingRecord = await s(DispensingRecord.findOne({
      prescriptionId: rx._id,
      status: "dispensed",
    }));
    if (existingRecord)
      throw ApiError.conflict("This prescription has already been fully dispensed");

    if (!["approved", "partial"].includes(rx.status))
      throw ApiError.badRequest(`Prescription status is "${rx.status}" — must be approved or partial`);

    // 2. Load all prescription items
    const allItems = await s(PrescriptionItem.find({ prescriptionId: rx._id }));
    if (allItems.length === 0)
      throw ApiError.badRequest("This prescription has no medicine items to dispense");
    const itemMap  = new Map(allItems.map((i) => [String(i._id), i]));

    // 4. Validate & resolve medicines; check stock and expiry
    let subtotal   = 0;
    let totalGst   = 0;
    const resolvedItems  = [];
    const invoiceItemDocs = [];

    for (const reqItem of items) {
      const pItem = itemMap.get(reqItem.prescriptionItemId);
      if (!pItem) throw ApiError.badRequest(`Prescription item ${reqItem.prescriptionItemId} not found`);
      if (pItem.isDispensed) throw ApiError.badRequest(`"${pItem.medicineName}" has already been dispensed`);

      let unitPrice = 0;
      let gstPct    = 0;
      let medicineId = null;

      // Resolve medicine from inventory (optional — might not be in inventory)
      if (reqItem.medicineId) {
        const med = await s(Medicine.findById(reqItem.medicineId));
        if (!med) throw ApiError.notFound(`Medicine ${reqItem.medicineId} not found in inventory`);
        assertOwnHospital(req, med.hospitalId);

        // Expiry check
        if (med.expiryDate && med.expiryDate <= new Date())
          throw ApiError.badRequest(`Medicine "${med.name}" has expired (batch: ${med.batchNumber ?? "N/A"})`);

        // Stock check
        if (med.stockQty < reqItem.quantityDispensed)
          throw ApiError.badRequest(
            `Insufficient stock for "${med.name}". Available: ${med.stockQty}, Requested: ${reqItem.quantityDispensed}`
          );

        // Deduct stock
        med.stockQty -= reqItem.quantityDispensed;
        await saveWithSession(med);

        unitPrice  = med.price;
        gstPct     = med.gstPercent ?? 0;
        medicineId = med._id;
      } else {
        // Name-based lookup fallback
        const med = await s(Medicine.findOne({
          hospitalId: rx.hospitalId,
          name: new RegExp(`^${reqItem.medicineName}$`, "i"),
          isActive: true,
        }));

        if (med) {
          if (med.expiryDate && med.expiryDate <= new Date())
            throw ApiError.badRequest(`Medicine "${med.name}" has expired`);

          if (med.stockQty < reqItem.quantityDispensed)
            throw ApiError.badRequest(
              `Insufficient stock for "${med.name}". Available: ${med.stockQty}`
            );

          med.stockQty -= reqItem.quantityDispensed;
          await saveWithSession(med);
          unitPrice  = med.price;
          gstPct     = med.gstPercent ?? 0;
          medicineId = med._id;
        }
      }

      const lineSubtotal = unitPrice * reqItem.quantityDispensed;
      const lineGst      = +(lineSubtotal * gstPct / 100).toFixed(2);
      const lineTotal    = +(lineSubtotal + lineGst).toFixed(2);
      subtotal  += lineSubtotal;
      totalGst  += lineGst;

      // Mark item dispensed
      pItem.isDispensed = true;
      await saveWithSession(pItem);

      resolvedItems.push({
        prescriptionItemId: pItem._id,
        medicineId,
        medicineName:      pItem.medicineName,
        quantityRequested: pItem.quantity || reqItem.quantityDispensed,
        quantityDispensed: reqItem.quantityDispensed,
        unitPrice,
        isDispensed: true,
      });

      invoiceItemDocs.push({
        description: pItem.medicineName,
        medicineId,
        quantity:   reqItem.quantityDispensed,
        unitPrice,
        gstPercent: gstPct,
        gstAmount:  lineGst,
        amount:     lineSubtotal,
        totalAmount: lineTotal,
        refId:      String(rx._id),
      });
    }

    // 5. Update prescription status
    const freshAll   = await s(PrescriptionItem.find({ prescriptionId: rx._id }));
    const allDone    = freshAll.every((i) => i.isDispensed);
    rx.status        = allDone ? "dispensed" : "partial";
    await saveWithSession(rx);

    // 6. Create invoice
    const totalAmount = +(subtotal + totalGst).toFixed(2);
    const invoice = new Invoice({
      patientId:      rx.patientId,
      hospitalId:     rx.hospitalId,
      prescriptionId: rx._id,
      type:           "pharmacy",
      subtotal:       +subtotal.toFixed(2),
      gstAmount:      +totalGst.toFixed(2),
      totalAmount,
      generatedBy:    req.user._id,
    });
    await saveWithSession(invoice);

    await (session
      ? InvoiceItem.insertMany(
          invoiceItemDocs.map((it) => ({ ...it, invoiceId: invoice._id })),
          { session }
        )
      : InvoiceItem.insertMany(
          invoiceItemDocs.map((it) => ({ ...it, invoiceId: invoice._id }))
        ));

    // 7. Create dispensing record
    const dispensingStatus = allDone ? "dispensed" : "partially_dispensed";
    const record = await (session
      ? DispensingRecord.create(
          [{
            prescriptionId: rx._id,
            patientId:      rx.patientId,
            hospitalId:     rx.hospitalId,
            invoiceId:      invoice._id,
            pharmacistId:   req.user._id,
            status:         dispensingStatus,
            items:          resolvedItems,
            totalAmount,
            notes,
          }],
          { session }
        )
      : DispensingRecord.create({
          prescriptionId: rx._id,
          patientId:      rx.patientId,
          hospitalId:     rx.hospitalId,
          invoiceId:      invoice._id,
          pharmacistId:   req.user._id,
          status:         dispensingStatus,
          items:          resolvedItems,
          totalAmount,
          notes,
        }));
    const savedRecord = Array.isArray(record) ? record[0] : record;

    if (session) {
      await session.commitTransaction();
      session.endSession();
    }

    // 8. Audit log
    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.dispense",
      targetType: "prescription", targetId: rx._id,
      hospitalId: rx.hospitalId,
      meta: { invoiceId: invoice._id, invoiceNumber: invoice.invoiceNumber, totalAmount, status: dispensingStatus },
    });

    // 9. Patient notification (fire-and-forget)
    notificationService.dispensingComplete({
      patientId:    rx.patientId,
      invoiceId:    invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      totalAmount,
    }).catch(() => {});

    res.json({
      success: true,
      prescription: rx,
      invoice,
      record: savedRecord,
    });
  } catch (err) {
    if (session) {
      await session.abortTransaction().catch(() => {});
      session.endSession();
    }
    next(err);
  }
};

export const cancelDispensing = async (req, res, next) => {
  try {
    const record = await DispensingRecord.findById(req.params.id);
    if (!record) throw ApiError.notFound("Dispensing record not found");
    assertOwnHospital(req, record.hospitalId);

    if (record.status === "dispensed")
      throw ApiError.badRequest("Cannot cancel a completed dispensing");
    if (record.status === "cancelled")
      throw ApiError.badRequest("Already cancelled");

    record.status = "cancelled";
    record.cancelReason = req.body.cancelReason;
    await record.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.dispense.cancel",
      targetType: "dispensingRecord", targetId: record._id,
      hospitalId: record.hospitalId,
      meta: { cancelReason: req.body.cancelReason },
    });

    res.json({ success: true, record });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
//  7.4  Invoices
// ─────────────────────────────────────────────────────────────────

export const listPharmacyInvoices = async (req, res, next) => {
  try {
    // Heal any legacy "unpaid" documents to "pending" (schema migration guard)
    await Invoice.updateMany(
      { type: "pharmacy", status: "unpaid" },
      { status: "pending" }
    );

    const filter = { type: "pharmacy", ...hospitalScopeFilter(req) };
    if (req.query.status)    filter.status = req.query.status;
    if (req.query.patientId) filter.patientId = req.query.patientId;

    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to)   filter.createdAt.$lte = new Date(req.query.to);
    }

    // Search by invoice number, patient name/email, or patient ObjectId
    if (req.query.search) {
      const q = String(req.query.search).trim();
      if (/^[0-9a-fA-F]{24}$/.test(q)) {
        filter.patientId = q;
      } else if (/^INV-/i.test(q)) {
        filter.invoiceNumber = { $regex: q, $options: "i" };
      } else {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(escaped, "i");
        const users = await User.find({ $or: [{ name: re }, { email: re }] }).select("_id");
        filter.patientId = { $in: users.map(u => u._id) };
      }
    }

    const result = await paginate(Invoice, filter, {
      page:  req.query.page,
      limit: req.query.limit,
      sort:  "-createdAt",
      populate: [
        { path: "patientId",    select: "name email" },
        { path: "generatedBy",  select: "name" },
        { path: "prescriptionId", select: "status" },
      ],
    });

    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

/** Revenue and count summary for the bills page stat cards. */
export const invoiceStats = async (req, res, next) => {
  try {
    // Heal legacy "unpaid" status before aggregating
    await Invoice.updateMany({ type: "pharmacy", status: "unpaid" }, { status: "pending" });

    const scope = { type: "pharmacy", ...hospitalScopeFilter(req) };
    const agg = await Invoice.aggregate([
      { $match: scope },
      {
        $group: {
          _id: "$status",
          count:   { $sum: 1 },
          revenue: { $sum: "$totalAmount" },
        },
      },
    ]);

    const stats = {
      total: 0, totalRevenue: 0,
      pending: 0, pendingAmount: 0,
      paid: 0, paidAmount: 0,
      refunded: 0, refundedAmount: 0,
    };
    for (const row of agg) {
      stats.total   += row.count;
      stats.totalRevenue += row.revenue;
      if (row._id === "pending")  { stats.pending  = row.count; stats.pendingAmount  = row.revenue; }
      if (row._id === "paid")     { stats.paid     = row.count; stats.paidAmount     = row.revenue; }
      if (row._id === "refunded") { stats.refunded = row.count; stats.refundedAmount = row.revenue; }
    }
    res.json({ success: true, stats });
  } catch (err) { next(err); }
};

export const getPharmacyInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate("patientId",    "name email phone")
      .populate("generatedBy",  "name")
      .populate("prescriptionId");

    if (!invoice || invoice.type !== "pharmacy")
      throw ApiError.notFound("Invoice not found");
    assertOwnHospital(req, invoice.hospitalId);

    const items = await InvoiceItem.find({ invoiceId: invoice._id });
    res.json({ success: true, invoice, items });
  } catch (err) { next(err); }
};

export const markInvoicePaid = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) throw ApiError.notFound("Invoice not found");
    assertOwnHospital(req, invoice.hospitalId);
    // Treat legacy "unpaid" as "pending" — allow marking paid
    if (invoice.status === "unpaid") invoice.status = "pending";
    if (invoice.status === "paid") throw ApiError.badRequest("Invoice is already paid");

    invoice.status = "paid";
    invoice.paidAt = req.body.paidAt ? new Date(req.body.paidAt) : new Date();
    if (req.body.notes) invoice.notes = req.body.notes;
    await invoice.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "pharmacy.invoice.paid",
      targetType: "invoice", targetId: invoice._id,
      hospitalId: invoice.hospitalId,
    });

    res.json({ success: true, invoice });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
//  7.5  Dispensing History
// ─────────────────────────────────────────────────────────────────

// listDispensingRecords above already handles all history queries.
// getDispensingRecord above handles single-record detail.
// Both are re-exported below as named aliases for route registration clarity.

export { listDispensingRecords as listDispensingHistory };

// ─────────────────────────────────────────────────────────────────
//  7.5  Patient-facing dispensing history
// ─────────────────────────────────────────────────────────────────

export const myDispensingHistory = async (req, res, next) => {
  try {
    const filter = { patientId: req.user._id };
    if (req.query.status) filter.status = req.query.status;

    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to)   filter.createdAt.$lte = new Date(req.query.to);
    }

    const result = await paginate(DispensingRecord, filter, {
      page:     req.query.page,
      limit:    req.query.limit,
      sort:     "-createdAt",
      populate: [
        { path: "pharmacistId",  select: "name" },
        { path: "invoiceId",     select: "invoiceNumber totalAmount status" },
        { path: "prescriptionId", select: "status createdAt" },
      ],
    });

    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};
