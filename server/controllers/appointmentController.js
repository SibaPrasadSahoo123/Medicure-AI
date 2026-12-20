import { Appointment } from "../models/Appointment.js";
import { Doctor } from "../models/Doctor.js";
import { Notification } from "../models/Notification.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";
import { auditService } from "../services/auditService.js";

export const listAppointments = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patientId = req.user._id;
    else if (req.user.role === "doctor") filter.doctorId = req.user._id;
    else if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    // super_admin: no filter

    if (req.query.status) filter.status = req.query.status;
    if (req.query.doctorId) filter.doctorId = req.query.doctorId;

    const result = await paginate(Appointment, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: { "slot.date": 1, "slot.startTime": 1 },
      populate: [
        { path: "patientId", select: "name email" },
        { path: "doctorId", select: "name" },
        { path: "hospitalId", select: "name address" },
      ],
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getAppointment = async (req, res, next) => {
  try {
    const appt = await Appointment.findById(req.params.id)
      .populate("patientId", "name email")
      .populate("doctorId", "name")
      .populate("hospitalId", "name address");
    if (!appt) throw ApiError.notFound("Appointment not found");
    res.json({ success: true, appointment: appt });
  } catch (err) {
    next(err);
  }
};

export const createAppointment = async (req, res, next) => {
  try {
    // Patients book for themselves.
    const patientId = req.user.role === "patient" ? req.user._id : req.body.patientId;
    if (!patientId) throw ApiError.badRequest("patientId is required");

    const doctor = await Doctor.findOne({ userId: req.body.doctorId, hospitalId: req.body.hospitalId });
    if (!doctor) throw ApiError.notFound("Doctor not found in this hospital");

    // ── Double-booking guard: one live appointment per doctor slot ──────
    if (req.body.slot?.date && req.body.slot?.startTime) {
      const dayStart = new Date(req.body.slot.date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
      const clash = await Appointment.findOne({
        doctorId: req.body.doctorId,
        hospitalId: req.body.hospitalId,
        "slot.date": { $gte: dayStart, $lt: dayEnd },
        "slot.startTime": req.body.slot.startTime,
        status: { $ne: "cancelled" },
      });
      if (clash) {
        throw ApiError.conflict(
          "This time slot has just been taken by another patient. Please pick a different slot."
        );
      }
    }

    const appt = await Appointment.create({
      ...req.body,
      patientId,
      doctorId: req.body.doctorId,
      hospitalId: req.body.hospitalId,
      status: "pending",
      createdBy: req.user._id,
    });

    // Notify the doctor's user account.
    await Notification.create({
      userId: req.body.doctorId,
      type: "appointment.new",
      title: "New appointment booked",
      message: `Appointment requested for ${req.body.slot?.date} ${req.body.slot?.startTime}`,
      link: `/app/doctor/queue`,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "appointment.create",
      targetType: "appointment",
      targetId: appt._id,
      meta: { patientId, doctorId: req.body.doctorId },
    });

    res.status(201).json({ success: true, appointment: appt });
  } catch (err) {
    next(err);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) throw ApiError.notFound("Appointment not found");

    // Patients may only cancel; doctors/hospital admins may change status.
    if (req.user.role === "patient" && String(appt.patientId) !== String(req.user._id))
      throw ApiError.forbidden("Not your appointment");
    if (req.user.role === "patient" && req.body.status !== "cancelled")
      throw ApiError.forbidden("Patients may only cancel appointments");

    appt.status = req.body.status;
    await appt.save();

    await Notification.create({
      userId: appt.patientId,
      type: "appointment.status",
      title: "Appointment updated",
      message: `Your appointment is now ${req.body.status}`,
      link: `/app/patient`,
    });

    await auditService.log({
      actorId: req.user._id,
      actorRole: req.user.role,
      action: "appointment.status",
      targetType: "appointment",
      targetId: appt._id,
      meta: { status: req.body.status },
    });

    res.json({ success: true, appointment: appt });
  } catch (err) {
    next(err);
  }
};

export const cancelAppointment = async (req, res, next) => {
  try {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) throw ApiError.notFound("Appointment not found");
    if (req.user.role === "patient" && String(appt.patientId) !== String(req.user._id))
      throw ApiError.forbidden("Not your appointment");
    appt.status = "cancelled";
    await appt.save();
    res.json({ success: true, appointment: appt });
  } catch (err) {
    next(err);
  }
};
