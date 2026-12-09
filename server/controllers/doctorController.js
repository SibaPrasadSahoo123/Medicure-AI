import { Doctor } from "../models/Doctor.js";
import { DoctorSchedule } from "../models/DoctorSchedule.js";
import { User } from "../models/User.js";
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
