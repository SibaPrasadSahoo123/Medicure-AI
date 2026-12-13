import { User }               from "../models/User.js";
import { Patient }            from "../models/Patient.js";
import { PatientConsent }     from "../models/PatientConsent.js";
import { Caregiver }          from "../models/Caregiver.js";
import { MedicationSchedule } from "../models/MedicationSchedule.js";
import { CareNote }           from "../models/CareNote.js";
import { PhotoReview }        from "../models/PhotoReview.js";
import { Reminder }           from "../models/Reminder.js";
import { Prescription }       from "../models/Prescription.js";
import { PrescriptionItem }   from "../models/PrescriptionItem.js";
import { Notification }       from "../models/Notification.js";
import { aiService }          from "../services/aiService.js";
import { auditService }       from "../services/auditService.js";
import { ApiError }           from "../utils/ApiError.js";
import { paginate }           from "../utils/paginate.js";

// 8.2 Consent-gated patient view
export const getPatientView = async (req, res, next) => {
  try {
    const { cg, consent } = req.caregiverContext;
    const fields = cg.authorisedFields;

    const [patientUser, patientProfile] = await Promise.all([
      User.findById(cg.patientId).select("name email phone"),
      Patient.findOne({ userId: cg.patientId }),
    ]);

    const view = {
      _id: cg.patientId, name: patientUser?.name, email: patientUser?.email,
      relation: cg.relation, authorisedFields: fields,
      consent: { _id: consent._id, scope: consent.scope, status: consent.status, expiresAt: consent.expiresAt, purpose: consent.purpose },
    };

    if (fields.includes("vitals") && patientProfile) {
      view.profile = {
        gender: patientProfile.gender, bloodGroup: patientProfile.bloodGroup,
        heightCm: patientProfile.heightCm, weightKg: patientProfile.weightKg,
        dateOfBirth: patientProfile.dateOfBirth,
        allergies: patientProfile.allergies ?? [], chronicConditions: patientProfile.chronicConditions ?? [],
      };
    }

    if (fields.includes("medications")) {
      const rxList = await Prescription.find({ patientId: cg.patientId }).sort("-createdAt").limit(10).lean();
      const rxIds  = rxList.map(r => r._id);
      const items  = await PrescriptionItem.find({ prescriptionId: { $in: rxIds } }).lean();
      view.recentPrescriptions = rxList.map(rx => ({
        _id: rx._id, status: rx.status, createdAt: rx.createdAt,
        items: items.filter(i => String(i.prescriptionId) === String(rx._id)).map(i => ({
          _id: i._id, medicineName: i.medicineName, dosage: i.dosage,
          frequency: i.frequency, duration: i.duration, instructions: i.instructions,
        })),
      }));
    }

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.patient.view", targetType: "patient", targetId: cg.patientId,
      meta: { fields },
    });

    res.json({ success: true, patientView: view });
  } catch (err) { next(err); }
};

// 8.3 Medication schedule
export const listSchedules = async (req, res, next) => {
  try {
    const { cg } = req.caregiverContext;
    const result = await paginate(MedicationSchedule, { patientId: cg.patientId, isActive: true },
      { page: req.query.page, limit: req.query.limit, sort: "medicineName" });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const createSchedule = async (req, res, next) => {
  try {
    const { cg } = req.caregiverContext;
    const { medicineName, dosage, frequency, instructions, startDate, endDate, todaySlots } = req.body;
    if (!medicineName) throw ApiError.badRequest("medicineName is required");
    if (!startDate)    throw ApiError.badRequest("startDate is required");

    const schedule = await MedicationSchedule.create({
      patientId: cg.patientId, caregiverId: req.user._id,
      medicineName, dosage, frequency, instructions,
      startDate: new Date(startDate), endDate: endDate ? new Date(endDate) : undefined,
      todaySlots: (todaySlots ?? []).map(t => ({ time: t.time, status: "pending" })),
      createdBy: req.user._id,
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.schedule.create", targetType: "medication_schedule", targetId: schedule._id,
      meta: { patientId: cg.patientId, medicineName },
    });

    res.status(201).json({ success: true, schedule });
  } catch (err) { next(err); }
};

export const updateScheduleSlot = async (req, res, next) => {
  try {
    const { cg } = req.caregiverContext;
    const schedule = await MedicationSchedule.findOne({ _id: req.params.id, patientId: cg.patientId });
    if (!schedule) throw ApiError.notFound("Schedule not found");

    const { slotIndex, status, note } = req.body;
    if (slotIndex === undefined || !status) throw ApiError.badRequest("slotIndex and status are required");
    const VALID = ["given", "missed", "skipped", "unable_to_confirm"];
    if (!VALID.includes(status)) throw ApiError.badRequest(`status must be one of: ${VALID.join(", ")}`);
    if (!schedule.todaySlots[slotIndex]) throw ApiError.badRequest("Invalid slotIndex");

    schedule.todaySlots[slotIndex].status    = status;
    schedule.todaySlots[slotIndex].updatedBy = req.user._id;
    schedule.todaySlots[slotIndex].updatedAt = new Date();
    schedule.todaySlots[slotIndex].takenAt   = status === "given" ? new Date() : undefined;
    if (note) schedule.todaySlots[slotIndex].note = note;
    schedule.markModified("todaySlots");
    await schedule.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.schedule.slot.update", targetType: "medication_schedule", targetId: schedule._id,
      meta: { slotIndex, status, patientId: cg.patientId },
    });

    res.json({ success: true, schedule });
  } catch (err) { next(err); }
};

// 8.3 Care notes
export const listCareNotes = async (req, res, next) => {
  try {
    const { cg } = req.caregiverContext;
    const result = await paginate(CareNote,
      { patientId: cg.patientId, caregiverId: req.user._id },
      { page: req.query.page, limit: req.query.limit, sort: "-createdAt" });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const createCareNote = async (req, res, next) => {
  try {
    const { cg, consent } = req.caregiverContext;
    const { note, category, vitals } = req.body;
    if (!note?.trim()) throw ApiError.badRequest("note is required");

    const careNote = await CareNote.create({
      patientId: cg.patientId, caregiverId: req.user._id,
      consentId: consent._id, note: note.trim(),
      category: category ?? "general", vitals: vitals ?? {},
    });

    await Notification.create({
      userId: cg.patientId, type: "caregiver.care_note",
      title: "Care update from your caregiver", message: note.trim().slice(0, 120),
      link: "/app/patient",
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.care_note.create", targetType: "care_note", targetId: careNote._id,
      meta: { patientId: cg.patientId, category },
    });

    res.status(201).json({ success: true, careNote });
  } catch (err) { next(err); }
};

// 8.4 Photo upload + AI mismatch
export const uploadCarePhoto = async (req, res, next) => {
  try {
    const { cg, consent } = req.caregiverContext;
    if (!req.file) throw ApiError.badRequest("A photo file is required");

    const ocrResult = await aiService.ocr({ filePath: req.file.path, filename: req.file.originalname, mimeType: req.file.mimetype });

    let mismatches = [], detectedMedicine = null, detectedStrength = null;
    if (ocrResult.text?.trim().length > 10) {
      const sumResult = await aiService.summarise({ text: ocrResult.text, language: "en-IN" });
      mismatches = sumResult.mismatches ?? [];
      const lines = ocrResult.text.split("\n").map(l => l.trim()).filter(Boolean);
      detectedMedicine = lines[0] ?? null;
      detectedStrength = lines[1] ?? null;
    }

    let expectedMedicine = null, expectedStrength = null;
    const prescriptionItemId = req.body.prescriptionItemId ?? null;
    if (prescriptionItemId) {
      const item = await PrescriptionItem.findById(prescriptionItemId).lean();
      if (item) {
        expectedMedicine = item.medicineName;
        expectedStrength = item.dosage;
        if (detectedMedicine && expectedMedicine &&
            detectedMedicine.toLowerCase().trim() !== expectedMedicine.toLowerCase().trim()) {
          mismatches.unshift({
            field: "medicine_name", detected: detectedMedicine, expected: expectedMedicine,
            message: `Detected "${detectedMedicine}" but prescription says "${expectedMedicine}".`,
            severity: "critical",
          });
        }
      }
    }

    const hasMismatch = mismatches.length > 0;
    const review = await PhotoReview.create({
      patientId: cg.patientId, caregiverId: req.user._id, consentId: consent._id,
      fileUrl: `/uploads/${req.file.filename}`, mimeType: req.file.mimetype, fileSize: req.file.size,
      title: req.body.title || `Care photo — ${new Date().toLocaleDateString()}`,
      extractedText: ocrResult.text, detectedMedicine, detectedStrength,
      prescriptionItemId: prescriptionItemId ?? undefined,
      expectedMedicine, expectedStrength, hasMismatch, mismatches, aiDisclaimer: ocrResult.disclaimer,
    });

    if (hasMismatch) {
      await Notification.create({
        userId: cg.patientId, type: "caregiver.photo.mismatch",
        title: "⚠️ Medicine photo mismatch detected",
        message: `${mismatches.length} AI-detected discrepancy(ies). A doctor should review.`,
        link: "/app/patient",
      });
    }

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "caregiver.photo.upload", targetType: "photo_review", targetId: review._id,
      meta: { patientId: cg.patientId, hasMismatch, mismatchCount: mismatches.length },
    });

    res.status(201).json({ success: true, review, mismatches, hasMismatch, disclaimer: ocrResult.disclaimer });
  } catch (err) { next(err); }
};

export const listPhotoReviews = async (req, res, next) => {
  try {
    const { cg } = req.caregiverContext;
    const filter = { patientId: cg.patientId, caregiverId: req.user._id };
    if (req.query.mismatchOnly === "true") filter.hasMismatch = true;
    const result = await paginate(PhotoReview, filter, { page: req.query.page, limit: req.query.limit, sort: "-createdAt" });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const listMismatchesForReview = async (req, res, next) => {
  try {
    const filter = { hasMismatch: true, reviewStatus: "pending" };
    const result = await paginate(PhotoReview, filter, {
      page: req.query.page, limit: req.query.limit, sort: "-createdAt",
      populate: [{ path: "patientId", select: "name email" }, { path: "caregiverId", select: "name email" }],
    });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const resolveMismatch = async (req, res, next) => {
  try {
    const review = await PhotoReview.findById(req.params.id);
    if (!review) throw ApiError.notFound("Photo review not found");
    if (!["doctor", "pharmacist", "hospital_admin", "super_admin"].includes(req.user.role)) {
      throw ApiError.forbidden("Only a doctor or pharmacist may resolve a mismatch flag");
    }
    const { status, reviewNote } = req.body;
    review.reviewStatus = status;
    review.reviewedBy   = req.user._id;
    review.reviewNote   = reviewNote.trim();
    review.reviewedAt   = new Date();
    await review.save();

    await Notification.create({
      userId: review.patientId, type: "caregiver.photo.mismatch.resolved",
      title: `Medicine photo mismatch ${status}`,
      message: reviewNote.trim().slice(0, 120), link: "/app/patient",
    });

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: `caregiver.photo.mismatch.${status}`, targetType: "photo_review", targetId: review._id,
      meta: { reviewNote: reviewNote.trim() },
    });

    res.json({ success: true, review });
  } catch (err) { next(err); }
};

// 8.5 Reminders
export const listReminders = async (req, res, next) => {
  try {
    const filter = { caregiverId: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    const result = await paginate(Reminder, filter, {
      page: req.query.page, limit: req.query.limit, sort: "scheduledAt",
    });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};

export const createReminder = async (req, res, next) => {
  try {
    const { cg, consent } = req.caregiverContext;
    const { title, description, type, scheduledAt, repeatPattern, notifyEmail } = req.body;
    if (!title)       throw ApiError.badRequest("title is required");
    if (!scheduledAt) throw ApiError.badRequest("scheduledAt is required");

    const reminder = await Reminder.create({
      caregiverId: req.user._id, patientId: cg.patientId, consentId: consent._id,
      title: title.trim(), description: description?.trim(),
      type: type ?? "medication", scheduledAt: new Date(scheduledAt),
      repeatPattern: repeatPattern ?? "none", notifyEmail: notifyEmail ?? false,
    });

    await Notification.create({
      userId: req.user._id, type: "caregiver.reminder.set",
      title: `Reminder: ${title.trim()}`,
      message: `Scheduled for ${new Date(scheduledAt).toLocaleString()}`,
      link: "/app/caregiver/reminders",
    });

    res.status(201).json({ success: true, reminder });
  } catch (err) { next(err); }
};

export const updateReminder = async (req, res, next) => {
  try {
    const reminder = await Reminder.findOne({ _id: req.params.id, caregiverId: req.user._id });
    if (!reminder) throw ApiError.notFound("Reminder not found");
    if (reminder.status === "auto_stopped") throw ApiError.forbidden("This reminder was auto-stopped — the consent was revoked or expired");

    const { status, title, description, scheduledAt } = req.body;
    if (title)                                        reminder.title       = title;
    if (description !== undefined)                    reminder.description = description;
    if (scheduledAt)                                  reminder.scheduledAt = new Date(scheduledAt);
    if (status && ["done","dismissed"].includes(status)) reminder.status = status;
    await reminder.save();
    res.json({ success: true, reminder });
  } catch (err) { next(err); }
};

// 8.5 Permissions list (auto-expire + auto-stop on every call)
export const listPermissions = async (req, res, next) => {
  try {
    const filter = { grantedToId: req.user._id, grantedToType: "caregiver" };
    const now    = new Date();

    const justExpired = await PatientConsent.find({ ...filter, status: "active", expiresAt: { $lte: now } }).select("_id");
    if (justExpired.length > 0) {
      const ids = justExpired.map(c => c._id);
      await PatientConsent.updateMany({ _id: { $in: ids } }, { status: "expired" });
      for (const c of justExpired) {
        await Reminder.updateMany({ consentId: c._id, status: "active" },
          { status: "auto_stopped", autoStoppedReason: "Consent expired", autoStoppedAt: now });
        await Caregiver.updateMany({ consentId: c._id, status: "active" }, { status: "expired", revokedAt: now });
        await auditService.log({
          actorId: req.user._id, actorRole: req.user.role,
          action: "consent.auto_expired", targetType: "consent", targetId: c._id,
        });
      }
    }

    const result = await paginate(PatientConsent, filter, { page: req.query.page, limit: req.query.limit, sort: "-createdAt" });
    res.json({ success: true, ...result });
  } catch (err) { next(err); }
};
