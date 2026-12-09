import { Prescription } from "../models/Prescription.js";
import { PrescriptionItem } from "../models/PrescriptionItem.js";
import { Invoice } from "../models/Invoice.js";
import { InvoiceItem } from "../models/InvoiceItem.js";
import { assertOwnHospital } from "../middleware/hospitalScope.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listPharmacyPrescriptions = async (req, res, next) => {
  try {
    const filter = { status: { $in: ["approved", "partial", "dispensed"] } };
    if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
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

export const getPharmacyPrescription = async (req, res, next) => {
  try {
    const rx = await Prescription.findById(req.params.id);
    if (!rx) throw ApiError.notFound("Prescription not found");
    assertOwnHospital(req, rx.hospitalId);
    const items = await PrescriptionItem.find({ prescriptionId: rx._id });
    res.json({ success: true, prescription: rx, items });
  } catch (err) {
    next(err);
  }
};

export const dispense = async (req, res, next) => {
  try {
    const rx = await Prescription.findById(req.body.prescriptionId);
    if (!rx) throw ApiError.notFound("Prescription not found");
    assertOwnHospital(req, rx.hospitalId);
    if (!["approved", "partial"].includes(rx.status))
      throw ApiError.badRequest("Prescription must be approved before dispensing");

    // Mark all requested items as dispensed.
    const allItems = await PrescriptionItem.find({ prescriptionId: rx._id });
    const requested = new Map(req.body.items.map((i) => [i.medicineName, i.quantity]));
    let totalAmount = 0;
    const invoiceItems = [];

    for (const item of allItems) {
      if (requested.has(item.medicineName)) {
        item.isDispensed = true;
        await item.save();
        const amount = item.quantity || 1; // price unknown; placeholder
        totalAmount += amount;
        invoiceItems.push({
          description: item.medicineName,
          quantity: item.quantity || 1,
          unitPrice: 1,
          amount,
          refId: String(rx._id),
        });
      }
    }

    const allDispensed = allItems.every((i) => i.isDispensed);
    rx.status = allDispensed ? "dispensed" : "partial";
    await rx.save();

    const invoice = await Invoice.create({
      patientId: rx.patientId,
      hospitalId: rx.hospitalId,
      type: "pharmacy",
      totalAmount,
      generatedBy: req.user._id,
    });
    await InvoiceItem.insertMany(
      invoiceItems.map((it) => ({ ...it, invoiceId: invoice._id }))
    );

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "pharmacy.dispense",
      targetType: "prescription",
      targetId: rx._id,
      meta: { invoiceId: invoice._id, totalAmount },
    });

    res.json({ success: true, prescription: rx, invoice });
  } catch (err) {
    next(err);
  }
};
