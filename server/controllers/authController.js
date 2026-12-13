import { User } from "../models/User.js";
import { Patient } from "../models/Patient.js";
import { Hospital } from "../models/Hospital.js";
import { HospitalMembership } from "../models/HospitalMembership.js";
import { hashPassword, comparePassword } from "../utils/hash.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken, tokenPayloadFor } from "../utils/jwt.js";
import { ApiError } from "../utils/ApiError.js";
import { auditService } from "../services/auditService.js";

/**
 * Register a new account.
 * - patient & caregiver self-register
 * - hospital_admin self-registers but the hospital must already exist (or be
 *   created via super admin) — staff accounts are added by a hospital admin.
 */
export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, hospitalId, hospitalName, hospitalRegNumber } = req.body;

    const existing = await User.findOne({ email });
    if (existing) throw ApiError.conflict("Email already registered");

    // For hospital_admin self-registration without an existing hospital,
    // create the hospital first (status "pending") so the user gets a hospitalId.
    let resolvedHospitalId = hospitalId;
    if (role === "hospital_admin" && !hospitalId && hospitalName) {
      // Check for duplicate registration number
      const existing = await Hospital.findOne({ registrationNumber: hospitalRegNumber });
      if (existing) throw ApiError.conflict("A hospital with that registration number already exists");

      const hospital = await Hospital.create({
        name: hospitalName,
        registrationNumber: hospitalRegNumber,
        status: "pending",
      });
      resolvedHospitalId = hospital._id;
    }

    const user = await User.create({
      name,
      email,
      password: await hashPassword(password),
      phone,
      role,
      hospitalId: role === "hospital_admin" ? resolvedHospitalId : undefined,
    });

    // Link admin to their hospital
    if (role === "hospital_admin" && resolvedHospitalId) {
      await Hospital.findByIdAndUpdate(resolvedHospitalId, { hospitalAdminId: user._id });
    }

    // Create a patient profile for patient users.
    if (role === "patient") {
      await Patient.create({ userId: user._id });
    }

    // If hospital staff, record the membership.
    if (["doctor", "nurse", "lab_staff", "pharmacist", "hospital_admin"].includes(role) && resolvedHospitalId) {
      await HospitalMembership.create({
        userId: user._id,
        hospitalId: resolvedHospitalId,
        role,
        status: role === "hospital_admin" ? "active" : "inactive",
        addedBy: user._id,
      });
    }

    await auditService.log({
      actorId: user._id,
      actorRole: role,
      action: "auth.register",
      targetType: "user",
      targetId: user._id,
      meta: { email },
    });

    const payload = tokenPayloadFor(user);
    res.status(201).json({
      success: true,
      user: user.toJSON(),
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password");
    if (!user) throw ApiError.unauthorized("Invalid email or password");

    const ok = await comparePassword(password, user.password);
    if (!ok) throw ApiError.unauthorized("Invalid email or password");
    if (user.status !== "active") throw ApiError.forbidden("Account is not active");

    user.lastLoginAt = new Date();
    await user.save();

    await auditService.log({
      actorId: user._id,
      actorRole: user.role,
      action: "auth.login",
      targetType: "user",
      targetId: user._id,
      ip: req.ip,
    });

    const payload = tokenPayloadFor(user);
    res.json({
      success: true,
      user: user.toJSON(),
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    });
  } catch (err) {
    next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    // Stateless JWT: the client discards tokens. We log the event for audit.
    if (req.user) {
      await auditService.log({
        actorId: req.user._id,
        actorRole: req.user.role,
        action: "auth.logout",
        ip: req.ip,
      });
    }
    res.json({ success: true, message: "Logged out" });
  } catch (err) {
    next(err);
  }
};

export const me = async (req, res) => {
  res.json({ success: true, user: req.user.toJSON() });
};

export const updateMe = async (req, res, next) => {
  try {
    const allowed = {};
    if (typeof req.body.name === "string") allowed.name = req.body.name;
    if (typeof req.body.phone === "string") allowed.phone = req.body.phone;
    const user = await User.findByIdAndUpdate(req.user._id, allowed, { new: true });
    res.json({ success: true, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    const decoded = verifyRefreshToken(refreshToken);

    const user = await User.findById(decoded.sub);
    if (!user) throw ApiError.unauthorized("User no longer exists");
    if (user.status !== "active") throw ApiError.forbidden("Account is not active");

    const payload = tokenPayloadFor(user);
    res.json({
      success: true,
      accessToken: signAccessToken(payload),
    });
  } catch (err) {
    next(err);
  }
};
