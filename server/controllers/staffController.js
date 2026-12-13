import { User }              from "../models/User.js";
import { Doctor }            from "../models/Doctor.js";
import { HospitalMembership } from "../models/HospitalMembership.js";
import { Department }        from "../models/Department.js";
import { hashPassword }      from "../utils/hash.js";
import { ApiError }          from "../utils/ApiError.js";
import { paginate }          from "../utils/paginate.js";
import { assertOwnHospital } from "../middleware/hospitalScope.js";
import { auditService }      from "../services/auditService.js";

const STAFF_ROLES = ["doctor", "nurse", "lab_staff", "pharmacist"];

// ── List all staff (all non-admin roles) of this hospital ──────────────
export const listStaff = async (req, res, next) => {
  try {
    const hospitalId = req.user.role === "super_admin"
      ? req.query.hospitalId
      : req.user.hospitalId;

    if (!hospitalId) throw ApiError.badRequest("hospitalId required");

    const filter = { hospitalId, role: { $in: STAFF_ROLES } };
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const re = new RegExp(req.query.search, "i");
      filter.$or = [{ name: re }, { email: re }];
    }

    const result = await paginate(User, filter, {
      page:  req.query.page,
      limit: req.query.limit ?? 50,
      sort:  "name",
    });

    // Enrich doctors with their Doctor profile (specialization, fee, dept)
    const userIds = result.items.map(u => String(u._id));
    const doctorProfiles = await Doctor.find({ userId: { $in: userIds } })
      .populate("departmentId", "name");
    const docMap = new Map(doctorProfiles.map(d => [String(d.userId), d]));

    const enriched = result.items.map(u => ({
      ...u.toJSON(),
      doctorProfile: docMap.get(String(u._id)) ?? null,
    }));

    res.json({ success: true, ...result, items: enriched });
  } catch (err) { next(err); }
};

// ── Get one staff member ──────────────────────────────────────────────
export const getStaff = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || !STAFF_ROLES.includes(user.role)) throw ApiError.notFound("Staff not found");
    assertOwnHospital(req, user.hospitalId);

    const doctorProfile = user.role === "doctor"
      ? await Doctor.findOne({ userId: user._id }).populate("departmentId", "name")
      : null;

    const membership = await HospitalMembership.findOne({ userId: user._id, hospitalId: user.hospitalId });

    res.json({ success: true, user, doctorProfile, membership });
  } catch (err) { next(err); }
};

// ── Add staff ─────────────────────────────────────────────────────────
// Creates User + HospitalMembership + Doctor profile in one call.
export const addStaff = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) throw ApiError.badRequest("Not assigned to a hospital");

    const {
      name, email, phone, password, role,
      // Doctor-specific extras
      departmentId, specialization, qualifications,
      experienceYears, consultationFee, consultMode, bio,
    } = req.body;

    if (!STAFF_ROLES.includes(role))
      throw ApiError.badRequest(`Role must be one of: ${STAFF_ROLES.join(", ")}`);

    const existing = await User.findOne({ email });
    if (existing) throw ApiError.conflict("Email already registered");

    const hashed = await hashPassword(password || "Welcome@1234");

    const user = await User.create({
      name, email, phone,
      password: hashed,
      role,
      hospitalId,
      status: "active",
    });

    // Membership record
    await HospitalMembership.create({
      userId: user._id,
      hospitalId,
      role,
      departmentId: departmentId || undefined,
      status: "active",
      addedBy: req.user._id,
    });

    // Doctor profile (only for doctor role)
    let doctorProfile = null;
    if (role === "doctor") {
      doctorProfile = await Doctor.create({
        userId: user._id,
        hospitalId,
        departmentId: departmentId || undefined,
        specialization, qualifications,
        experienceYears, consultationFee, consultMode, bio,
        status: "active",
      });
    }

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "staff.add",
      targetType: "user", targetId: user._id,
      hospitalId,
      meta: { role, email },
    });

    res.status(201).json({ success: true, user, doctorProfile });
  } catch (err) { next(err); }
};

// ── Update staff ──────────────────────────────────────────────────────
export const updateStaff = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || !STAFF_ROLES.includes(user.role)) throw ApiError.notFound("Staff not found");
    assertOwnHospital(req, user.hospitalId);

    const { name, phone, departmentId, specialization, qualifications,
            experienceYears, consultationFee, consultMode, bio } = req.body;

    if (name)  user.name  = name;
    if (phone) user.phone = phone;
    await user.save();

    // Update doctor profile if doctor role
    let doctorProfile = null;
    if (user.role === "doctor") {
      doctorProfile = await Doctor.findOneAndUpdate(
        { userId: user._id },
        { departmentId, specialization, qualifications,
          experienceYears, consultationFee, consultMode, bio },
        { new: true, omitUndefined: true }
      );
      // If no doctor profile exists yet, create one
      if (!doctorProfile) {
        doctorProfile = await Doctor.create({
          userId: user._id, hospitalId: user.hospitalId,
          departmentId, specialization, qualifications,
          experienceYears, consultationFee, consultMode, bio,
        });
      }
    }

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "staff.update",
      targetType: "user", targetId: user._id,
      hospitalId: user.hospitalId,
    });

    res.json({ success: true, user, doctorProfile });
  } catch (err) { next(err); }
};

// ── Deactivate / Reactivate staff ─────────────────────────────────────
export const setStaffStatus = async (req, res, next) => {
  try {
    const { status } = req.body; // "active" | "inactive"
    if (!["active", "inactive"].includes(status))
      throw ApiError.badRequest("status must be active or inactive");

    const user = await User.findById(req.params.id);
    if (!user || !STAFF_ROLES.includes(user.role)) throw ApiError.notFound("Staff not found");
    assertOwnHospital(req, user.hospitalId);

    user.status = status;
    await user.save();

    // Mirror on membership and doctor profile
    await HospitalMembership.updateOne(
      { userId: user._id, hospitalId: user.hospitalId },
      { status }
    );
    if (user.role === "doctor") {
      await Doctor.updateOne({ userId: user._id }, { status });
    }

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: `staff.${status === "inactive" ? "deactivate" : "reactivate"}`,
      targetType: "user", targetId: user._id,
      hospitalId: user.hospitalId,
    });

    res.json({ success: true, user });
  } catch (err) { next(err); }
};

// ── List departments for this hospital (for form dropdowns) ───────────
export const listHospitalDepartments = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) throw ApiError.badRequest("Not assigned to a hospital");
    const depts = await Department.find({ hospitalId }).sort("name");
    res.json({ success: true, items: depts });
  } catch (err) { next(err); }
};

// ── Create department ─────────────────────────────────────────────────
export const createDepartment = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) throw ApiError.badRequest("Not assigned to a hospital");

    const { name, description } = req.body;
    const existing = await Department.findOne({ hospitalId, name });
    if (existing) throw ApiError.conflict(`Department "${name}" already exists`);

    const dept = await Department.create({ name, description, hospitalId });
    res.status(201).json({ success: true, department: dept });
  } catch (err) { next(err); }
};

// ── Reset staff password ──────────────────────────────────────────────
export const resetStaffPassword = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user || !STAFF_ROLES.includes(user.role)) throw ApiError.notFound("Staff not found");
    assertOwnHospital(req, user.hospitalId);

    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6)
      throw ApiError.badRequest("Password must be at least 6 characters");

    user.password = await hashPassword(newPassword);
    await user.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "staff.resetPassword",
      targetType: "user", targetId: user._id,
      hospitalId: user.hospitalId,
    });

    res.json({ success: true, message: "Password reset successfully" });
  } catch (err) { next(err); }
};

// ══════════════════════════════════════════════════════════════════════════════
//  DEPARTMENTS — full CRUD
// ══════════════════════════════════════════════════════════════════════════════

import { DoctorSchedule } from "../models/DoctorSchedule.js";

export const getDepartment = async (req, res, next) => {
  try {
    const hospitalId = req.user.role === "super_admin" ? undefined : req.user.hospitalId;
    const dept = await Department.findById(req.params.id)
      .populate("headDoctorId", "name email");
    if (!dept) throw ApiError.notFound("Department not found");
    if (hospitalId && String(dept.hospitalId) !== String(hospitalId))
      throw ApiError.forbidden("Not your hospital");

    // Count staff in this dept
    const staffCount = await Doctor.countDocuments({ departmentId: dept._id });
    res.json({ success: true, department: dept, staffCount });
  } catch (err) { next(err); }
};

export const updateDepartment = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    const dept = await Department.findById(req.params.id);
    if (!dept) throw ApiError.notFound("Department not found");
    if (hospitalId && String(dept.hospitalId) !== String(hospitalId))
      throw ApiError.forbidden("Not your hospital");

    const { name, description, headDoctorId } = req.body;
    if (name) dept.name = name;
    if (description !== undefined) dept.description = description;
    if (headDoctorId !== undefined) dept.headDoctorId = headDoctorId || null;
    await dept.save();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "department.update", targetType: "department", targetId: dept._id,
      hospitalId: dept.hospitalId,
    });
    res.json({ success: true, department: dept });
  } catch (err) { next(err); }
};

export const deleteDepartment = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    const dept = await Department.findById(req.params.id);
    if (!dept) throw ApiError.notFound("Department not found");
    if (hospitalId && String(dept.hospitalId) !== String(hospitalId))
      throw ApiError.forbidden("Not your hospital");

    // Unlink any doctors/memberships in this dept
    await Doctor.updateMany({ departmentId: dept._id }, { $unset: { departmentId: "" } });
    await dept.deleteOne();

    await auditService.log({
      actorId: req.user._id, actorRole: req.user.role,
      action: "department.delete", targetType: "department", targetId: req.params.id,
      hospitalId: dept.hospitalId,
    });
    res.json({ success: true, message: "Department deleted" });
  } catch (err) { next(err); }
};

export const getDepartmentStaff = async (req, res, next) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) throw ApiError.notFound("Department not found");

    const doctors = await Doctor.find({ departmentId: dept._id })
      .populate("userId", "name email phone status");
    res.json({ success: true, items: doctors });
  } catch (err) { next(err); }
};

// ══════════════════════════════════════════════════════════════════════════════
//  SCHEDULES — list all hospital schedules, manage doctor schedules
// ══════════════════════════════════════════════════════════════════════════════

/** List ALL schedules for every doctor in this hospital */
export const listHospitalSchedules = async (req, res, next) => {
  try {
    const hospitalId = req.user.hospitalId;
    if (!hospitalId) throw ApiError.badRequest("Not assigned to a hospital");

    // Find all doctors in this hospital
    const filter = { hospitalId };
    if (req.query.doctorId)   filter._id = req.query.doctorId;
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;

    const doctors = await Doctor.find(filter)
      .populate("userId", "name email")
      .populate("departmentId", "name");

    const doctorIds = doctors.map(d => d._id);
    const schedules = await DoctorSchedule.find({ doctorId: { $in: doctorIds } })
      .sort("dayOfWeek");

    // Group schedules by doctorId for the response
    const schedulesByDoctor = {};
    for (const doc of doctors) {
      schedulesByDoctor[String(doc._id)] = {
        doctor: doc,
        schedules: [],
      };
    }
    for (const sch of schedules) {
      const key = String(sch.doctorId);
      if (schedulesByDoctor[key]) schedulesByDoctor[key].schedules.push(sch);
    }

    res.json({
      success: true,
      items: Object.values(schedulesByDoctor),
      total: doctors.length,
    });
  } catch (err) { next(err); }
};

/** Get schedules for a single doctor */
export const getDoctorSchedules = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.doctorId)
      .populate("userId", "name email")
      .populate("departmentId", "name");
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);

    const schedules = await DoctorSchedule.find({ doctorId: doctor._id }).sort("dayOfWeek");
    res.json({ success: true, doctor, schedules });
  } catch (err) { next(err); }
};

/** Add a schedule slot for a doctor */
export const addDoctorSchedule = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.doctorId);
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);

    const { dayOfWeek, startTime, endTime, slotDurationMin, isAvailable } = req.body;

    // Prevent duplicate day entries
    const existing = await DoctorSchedule.findOne({ doctorId: doctor._id, dayOfWeek });
    if (existing) throw ApiError.conflict(`Schedule for this day already exists. Update or delete it first.`);

    const schedule = await DoctorSchedule.create({
      doctorId: doctor._id,
      dayOfWeek, startTime, endTime,
      slotDurationMin: slotDurationMin ?? 30,
      isAvailable: isAvailable ?? true,
    });
    res.status(201).json({ success: true, schedule });
  } catch (err) { next(err); }
};

/** Update a schedule slot */
export const updateDoctorSchedule = async (req, res, next) => {
  try {
    const schedule = await DoctorSchedule.findById(req.params.scheduleId);
    if (!schedule) throw ApiError.notFound("Schedule not found");

    const doctor = await Doctor.findById(schedule.doctorId);
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);

    Object.assign(schedule, req.body);
    await schedule.save();
    res.json({ success: true, schedule });
  } catch (err) { next(err); }
};

/** Delete a schedule slot */
export const deleteDoctorSchedule = async (req, res, next) => {
  try {
    const schedule = await DoctorSchedule.findById(req.params.scheduleId);
    if (!schedule) throw ApiError.notFound("Schedule not found");

    const doctor = await Doctor.findById(schedule.doctorId);
    if (doctor) assertOwnHospital(req, doctor.hospitalId);

    await schedule.deleteOne();
    res.json({ success: true, message: "Schedule deleted" });
  } catch (err) { next(err); }
};

/** Bulk replace all schedules for a doctor (convenient for the form) */
export const setDoctorSchedules = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.doctorId);
    if (!doctor) throw ApiError.notFound("Doctor not found");
    assertOwnHospital(req, doctor.hospitalId);

    const { schedules } = req.body; // array of { dayOfWeek, startTime, endTime, slotDurationMin, isAvailable }
    if (!Array.isArray(schedules)) throw ApiError.badRequest("schedules must be an array");

    await DoctorSchedule.deleteMany({ doctorId: doctor._id });
    const created = schedules.length
      ? await DoctorSchedule.insertMany(
          schedules.map(s => ({ ...s, doctorId: doctor._id }))
        )
      : [];

    res.json({ success: true, schedules: created });
  } catch (err) { next(err); }
};
