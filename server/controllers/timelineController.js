/**
 * Medicure AI — Unified Medical Timeline
 * =========================================
 * Merges all patient medical events into a single chronological stream.
 * Authorisation mirrors patientRoutes (patients see their own; clinical
 * staff see based on their role; super_admin sees all).
 *
 * Event types returned:
 *   appointment  — scheduled / completed consultations
 *   consultation — clinical notes and diagnosis
 *   prescription — medication orders
 *   lab_order    — test requests
 *   lab_result   — uploaded test results
 *   medical_record — uploaded documents, AI summaries, voice notes
 *   payment      — Razorpay transactions
 *   invoice      — billing records
 *   vitals       — vital-sign recordings
 */

import { Appointment }   from "../models/Appointment.js";
import { Consultation }  from "../models/Consultation.js";
import { Prescription }  from "../models/Prescription.js";
import { PrescriptionItem } from "../models/PrescriptionItem.js";
import { LabOrder }      from "../models/LabOrder.js";
import { LabResult }     from "../models/LabResult.js";
import { MedicalRecord } from "../models/MedicalRecord.js";
import { Payment }       from "../models/Payment.js";
import { Invoice }       from "../models/Invoice.js";
import { Vitals }        from "../models/Vitals.js";
import { ApiError }      from "../utils/ApiError.js";

function resolvePatientId(req) {
  const { role } = req.user;
  if (role === "patient") return String(req.user._id);
  const qp = req.query.patientId;
  if (!qp) throw ApiError.badRequest("patientId query parameter is required.");
  return qp;
}

async function fetchAll(patientId, types, from, to) {
  const all = types || [
    "appointment", "consultation", "prescription",
    "lab_order", "lab_result", "medical_record",
    "payment", "invoice", "vitals",
  ];

  const tasks = [];

  if (all.includes("appointment")) {
    tasks.push(
      Appointment.find({ patientId })
        .populate("doctorId", "name")
        .populate("hospitalId", "name")
        .lean()
        .then(docs => docs.map(d => ({
          type:        "appointment",
          date:        d.slot?.date ?? d.createdAt,
          id:          String(d._id),
          title:       `Appointment — ${d.reason || "General consultation"}`,
          status:      d.status,
          doctor:      d.doctorId?.name ?? "—",
          hospital:    d.hospitalId?.name ?? "—",
          slotTime:    d.slot?.startTime,
          raw:         d,
        })))
    );
  }

  if (all.includes("consultation")) {
    tasks.push(
      Consultation.find({ patientId })
        .populate("doctorId", "name")
        .lean()
        .then(docs => docs.map(d => ({
          type:     "consultation",
          date:     d.startedAt ?? d.createdAt,
          id:       String(d._id),
          title:    "Doctor consultation",
          status:   d.status,
          doctor:   d.doctorId?.name ?? "—",
          diagnosis: d.diagnosis,
          notes:    d.notes,
          raw:      d,
        })))
    );
  }

  if (all.includes("prescription")) {
    const rxs = await Prescription.find({ patientId })
      .populate("doctorId", "name")
      .lean();
    const rxIds = rxs.map(r => r._id);
    const items = await PrescriptionItem.find({ prescriptionId: { $in: rxIds } }).lean();
    const itemMap = {};
    items.forEach(it => {
      const key = String(it.prescriptionId);
      (itemMap[key] = itemMap[key] || []).push(it);
    });
    tasks.push(
      Promise.resolve(rxs.map(d => ({
        type:    "prescription",
        date:    d.createdAt,
        id:      String(d._id),
        title:   "Prescription issued",
        status:  d.status,
        doctor:  d.doctorId?.name ?? "—",
        items:   itemMap[String(d._id)] ?? [],
        raw:     d,
      })))
    );
  }

  if (all.includes("lab_order")) {
    tasks.push(
      LabOrder.find({ patientId })
        .populate("doctorId", "name")
        .lean()
        .then(docs => docs.map(d => ({
          type:     "lab_order",
          date:     d.createdAt,
          id:       String(d._id),
          title:    `Lab test: ${d.testName}`,
          status:   d.status,
          testName: d.testName,
          testCode: d.testCode,
          doctor:   d.doctorId?.name ?? "—",
          priority: d.priority,
          raw:      d,
        })))
    );
  }

  if (all.includes("lab_result")) {
    tasks.push(
      LabResult.find({ patientId }).lean()
        .then(docs => docs.map(d => ({
          type:         "lab_result",
          date:         d.verifiedAt ?? d.createdAt,
          id:           String(d._id),
          title:        "Lab result uploaded",
          status:       d.status,
          resultFileUrl: d.resultFileUrl,
          raw:          d,
        })))
    );
  }

  if (all.includes("medical_record")) {
    tasks.push(
      MedicalRecord.find({ patientId }).lean()
        .then(docs => docs.map(d => ({
          type:    "medical_record",
          date:    d.createdAt,
          id:      String(d._id),
          title:   d.title || `Medical record — ${d.type}`,
          status:  d.doctorApproved ? "approved" : d.approvedByPatient ? "pending_doctor" : "draft",
          subType: d.type,
          fileUrl: d.fileUrl,
          raw:     d,
        })))
    );
  }

  if (all.includes("payment")) {
    tasks.push(
      Payment.find({ patientId }).lean()
        .then(docs => docs.map(d => ({
          type:        "payment",
          date:        d.createdAt,
          id:          String(d._id),
          title:       `Payment — ${d.serviceName ?? d.serviceType}`,
          status:      d.status,
          amountInr:   d.amount / 100,
          serviceType: d.serviceType,
          receiptNumber: d.receiptNumber,
          raw:         d,
        })))
    );
  }

  if (all.includes("invoice")) {
    tasks.push(
      Invoice.find({ patientId }).lean()
        .then(docs => docs.map(d => ({
          type:          "invoice",
          date:          d.createdAt,
          id:            String(d._id),
          title:         `Invoice ${d.invoiceNumber ?? d._id.toString().slice(-6)}`,
          status:        d.status,
          totalAmount:   d.totalAmount,
          invoiceType:   d.type,
          raw:           d,
        })))
    );
  }

  if (all.includes("vitals")) {
    tasks.push(
      Vitals.find({ patientId }).lean()
        .then(docs => docs.map(d => ({
          type:   "vitals",
          date:   d.recordedAt ?? d.createdAt,
          id:     String(d._id),
          title:  "Vital signs recorded",
          status: "recorded",
          source: d.source,
          raw:    d,
        })))
    );
  }

  const resolved = await Promise.all(tasks);
  let events = resolved.flat();

  // Date-range filter
  if (from || to) {
    events = events.filter(e => {
      const d = new Date(e.date);
      if (isNaN(d.getTime())) return true;
      if (from && d < new Date(from)) return false;
      if (to   && d > new Date(to))   return false;
      return true;
    });
  }

  // Sort descending (most recent first)
  events.sort((a, b) => new Date(b.date) - new Date(a.date));

  return events;
}

export const getTimeline = async (req, res, next) => {
  try {
    const patientId = resolvePatientId(req);
    const { types, from, to } = req.query;
    const typesArr = types ? String(types).split(",") : null;

    const page  = Math.max(1, Number(req.query.page)  || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));

    const allEvents = await fetchAll(patientId, typesArr, from, to);

    const total = allEvents.length;
    const start = (page - 1) * limit;
    const items = allEvents.slice(start, start + limit);

    res.json({
      success: true,
      items,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
};
