import { Doctor } from "../models/Doctor.js";
import { DoctorSchedule } from "../models/DoctorSchedule.js";
import { User } from "../models/User.js";
import { Appointment } from "../models/Appointment.js";
import { Prescription } from "../models/Prescription.js";
import { LabOrder } from "../models/LabOrder.js";
import { LabResult } from "../models/LabResult.js";
import { Consultation } from "../models/Consultation.js";
import { assertOwnHospital } from "../middleware/hospitalScope.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";

export const listDoctors = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.hospitalId) filter.hospitalId = req.query.hospitalId;
    else if (req.user.role !== "super_admin" && req.user.hospitalId)
      filter.hospitalId = req.user.hospitalId;
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;

    const result = await paginate(Doctor, filter, {
      page: req.query.page,
      limit: req.query.limit,
      populate: { path: "userId", select: "name email phone" },
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id).populate("userId", "name email phone");
    if (!doctor) throw ApiError.notFound("Doctor not found");
    res.json({ success: true, doctor });
  } catch (err) {
    next(err);
  }
};

export const createDoctor = async (req, res, next) => {
  try {
    assertOwnHospital(req, req.body.hospitalId);

    const targetUser = await User.findById(req.body.userId);
    if (!targetUser) throw ApiError.notFound("User not found");
    if (targetUser.role !== "doctor")
      throw ApiError.badRequest("Target user does not have the doctor role");

    const existing = await Doctor.findOne({ userId: req.body.userId });
    if (existing) throw ApiError.conflict("Doctor profile already exists");

    const doctor = await Doctor.create({ ...req.body });
    res.status(201).json({ success: true, doctor });
  } catch (err) {
    next(err);
  }
};

export const updateDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);
    res.json({ success: true, doctor });
  } catch (err) {
    next(err);
  }
};

export const deleteDoctor = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);
    await doctor.deleteOne();
    res.json({ success: true, message: "Doctor removed" });
  } catch (err) {
    next(err);
  }
};

export const getSchedules = async (req, res, next) => {
  try {
    const schedules = await DoctorSchedule.find({ doctorId: req.params.id }).sort("dayOfWeek");
    res.json({ success: true, items: schedules });
  } catch (err) {
    next(err);
  }
};

export const addSchedule = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);

    const schedule = await DoctorSchedule.create({ doctorId: req.params.id, ...req.body });
    res.status(201).json({ success: true, schedule });
  } catch (err) {
    next(err);
  }
};

export const removeSchedule = async (req, res, next) => {
  try {
    const schedule = await DoctorSchedule.findOneAndDelete({
      _id: req.params.scheduleId,
      doctorId: req.params.id,
    });
    if (!schedule) throw ApiError.notFound("Schedule not found");
    res.json({ success: true, message: "Schedule removed" });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/doctors/me/dashboard
 * Returns all data the Doctor Dashboard needs in one round-trip:
 *   - today's appointment queue (with patient names)
 *   - this week's schedule slots
 *   - pending Rx approvals count + list
 *   - pending lab results awaiting doctor review
 *   - recent consultations
 *   - aggregate stats
 */
export const getDashboard = async (req, res, next) => {
  try {
    const doctorId    = req.user._id;
    const hospitalId  = req.user.hospitalId;

    const todayStart  = new Date(); todayStart.setHours(0,  0,  0, 0);
    const todayEnd    = new Date(); todayEnd.setHours(23, 59, 59, 999);

    // Run all queries in parallel for speed
    const [
      todayAppointments,
      upcomingAppointments,
      pendingRx,
      pendingLabResults,
      recentConsultations,
      weekSchedule,
      totalPatients,
    ] = await Promise.all([
      // Today's queue — all statuses except cancelled/no_show
      Appointment.find({
        doctorId,
        "slot.date": { $gte: todayStart, $lte: todayEnd },
        status: { $nin: ["cancelled", "no_show"] },
      })
        .populate("patientId", "name email phone")
        .populate("hospitalId", "name")
        .sort("slot.startTime")
        .lean(),

      // Upcoming (next 7 days, not today, confirmed/pending only)
      Appointment.find({
        doctorId,
        "slot.date": { $gt: todayEnd, $lte: new Date(Date.now() + 7 * 86400000) },
        status: { $in: ["pending", "confirmed"] },
      })
        .populate("patientId", "name email")
        .sort("slot.date slot.startTime")
        .limit(5)
        .lean(),

      // Prescriptions created by this doctor awaiting approval
      Prescription.find({ doctorId, status: "created" })
        .populate("patientId", "name email")
        .sort("-createdAt")
        .limit(10)
        .lean(),

      // Lab results sent to doctor but not yet reviewed
      LabResult.find({ status: "sent_to_doctor" })
        .populate({ path: "labOrderId", populate: { path: "patientId", select: "name" } })
        .sort("-createdAt")
        .limit(10)
        .lean(),

      // 5 most recent completed consultations for this doctor
      Consultation.find({ doctorId, status: "completed" })
        .populate("patientId", "name email")
        .populate("appointmentId", "slot reason")
        .sort("-endedAt")
        .limit(5)
        .lean(),

      // Doctor's schedule for the current week
      DoctorSchedule.find({ doctorId }).sort("dayOfWeek").lean(),

      // Distinct patients seen by this doctor (all-time)
      Appointment.distinct("patientId", { doctorId }),
    ]);

    // Stats summary
    const inConsultation = todayAppointments.filter(a => a.status === "in_consultation").length;
    const completedToday  = todayAppointments.filter(a => a.status === "completed").length;
    const waitingToday    = todayAppointments.filter(a => ["pending", "confirmed"].includes(a.status)).length;

    res.json({
      success: true,
      stats: {
        todayTotal:        todayAppointments.length,
        waitingNow:        waitingToday,
        inConsultation,
        completedToday,
        pendingRxCount:    pendingRx.length,
        pendingLabCount:   pendingLabResults.length,
        totalPatients:     totalPatients.length,
        weekScheduleDays:  weekSchedule.length,
      },
      todayQueue:          todayAppointments,
      upcomingAppointments,
      pendingRx,
      pendingLabResults,
      recentConsultations,
      weekSchedule,
    });
  } catch (err) { next(err); }
};

/**
 * GET /api/doctors/me/patient/:patientId
 * Returns appointment history + prescriptions + lab orders for a patient
 * of this doctor — only data belonging to this doctor/hospital.
 */
export const getPatientContext = async (req, res, next) => {
  try {
    const doctorId  = req.user._id;
    const patientId = req.params.patientId;

    // Verify this doctor has at least one appointment with the patient
    const hasAppt = await Appointment.findOne({ doctorId, patientId });
    if (!hasAppt)
      throw ApiError.forbidden("No appointment history with this patient");

    const [appointments, prescriptions, labOrders, consultations] = await Promise.all([
      Appointment.find({ doctorId, patientId }).sort("-slot.date").limit(20).lean(),
      Prescription.find({ doctorId, patientId }).sort("-createdAt").limit(10).lean(),
      LabOrder.find({ doctorId, patientId }).sort("-createdAt").limit(10)
        .populate("hospitalId", "name").lean(),
      Consultation.find({ doctorId, patientId }).sort("-createdAt").limit(10).lean(),
    ]);

    res.json({ success: true, appointments, prescriptions, labOrders, consultations });
  } catch (err) { next(err); }
};
