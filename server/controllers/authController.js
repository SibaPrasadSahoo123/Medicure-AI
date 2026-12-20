import { User } from "../models/User.js";
import { Patient } from "../models/Patient.js";
import { Hospital } from "../models/Hospital.js";
import { HospitalMembership } from "../models/HospitalMembership.js";
import { hashPassword, comparePassword } from "../utils/hash.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken, tokenPayloadFor } from "../utils/jwt.js";
import { verifyFirebaseToken } from "../middleware/firebaseAuth.js";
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
    if (typeof req.body.name        === "string") allowed.name        = req.body.name;
    if (typeof req.body.phone       === "string") allowed.phone       = req.body.phone;
    if (typeof req.body.avatar      === "string") allowed.avatar      = req.body.avatar;
    if (typeof req.body.avatarPublicId === "string") allowed.avatarPublicId = req.body.avatarPublicId;
    const user = await User.findByIdAndUpdate(req.user._id, allowed, { new: true });
    res.json({ success: true, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /auth/me
 *
 * Soft-deletes the authenticated user's MongoDB account.
 * Hard deletion of the Firebase Auth credential is performed by the client
 * using firebase/auth deleteUser() before calling this endpoint.
 *
 * We set status = "deleted" rather than removing the document immediately so
 * linked medical records, audit logs and invoices retain their foreign-key
 * references for the statutory medical-record retention period.
 */
export const deleteMe = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        status:       "deleted",
        email:        `deleted_${Date.now()}_${req.user.email}`,  // free the email slot
        name:         "Deleted User",
        avatar:       "",
        avatarPublicId: "",
        firebaseUid:  null,
      },
      { new: true }
    );
    if (!user) throw ApiError.notFound("User not found.");

    await auditService.log({
      actorId:    req.user._id,
      actorRole:  req.user.role,
      action:     "auth.account.delete",
      targetType: "user",
      targetId:   req.user._id,
      ip:         req.ip,
    });

    res.json({ success: true, message: "Account deleted. Firebase credentials were removed by the client." });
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

/**
 * POST /auth/firebase
 *
 * Called by the React client after every Firebase sign-in or sign-up.
 * Verifies the Firebase ID token using either:
 *   - Firebase Admin SDK (if FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY are set), or
 *   - Public JWKS verification (if only FIREBASE_PROJECT_ID is set — no service account needed)
 *
 * Then either creates or returns the linked MongoDB User.
 * Does NOT require the standard `protect` middleware — the ID token IS the credential.
 */
export const firebaseAuth = async (req, res, next) => {
  try {
    const {
      idToken,
      name,
      role,            // INTENTIONALLY no default — see logic below
      phone,
      hospitalName,
      hospitalRegNumber,
    } = req.body;

    if (!idToken) throw ApiError.badRequest("Firebase ID token is required");

    // ── 1. Verify Firebase ID token ────────────────────────────────────────
    let decoded;
    try {
      decoded = await verifyFirebaseToken(idToken);
    } catch (verifyErr) {
      console.error("[firebaseAuth] Token verification failed:", verifyErr?.message || verifyErr);
      throw ApiError.unauthorized(
        "Firebase token verification failed: " + (verifyErr?.message || "invalid token")
      );
    }

    const { uid, email, name: firebaseName } = decoded;

    if (!uid) throw ApiError.unauthorized("Firebase token has no uid");
    if (!email) throw ApiError.badRequest("Firebase account has no email address");

    const resolvedName = name || firebaseName || email.split("@")[0] || "User";

    // ── 2. Find existing user (by Firebase UID first, then by email) ───────
    let user = await User.findOne({ firebaseUid: uid });

    if (!user) {
      // Check if an account with this email already exists (created via
      // the legacy JWT flow by a Hospital Admin, for example).
      user = await User.findOne({ email: email.toLowerCase() });

      if (user) {
        // ── 2a. Link existing account to Firebase ─────────────────────────
        // NEVER overwrite the role that was assigned to this account.
        // The existing role in MongoDB is the authoritative source.
        user.firebaseUid = uid;
        await user.save();
        console.log(
          `[firebaseAuth] Linked existing account ${email} ` +
          `(role: ${user.role}) to Firebase UID ${uid}`
        );
      } else {
        // ── 2b. No existing account — this is a new registration ──────────
        // A role MUST be explicitly provided in this case. We never silently
        // default a new user to "patient" because that would incorrectly assign
        // the patient role to a lab_staff, doctor, nurse, etc. who signed in
        // before their Hospital Admin created their account via the JWT flow.
        if (!role) {
          // The Firebase account exists but has no corresponding MongoDB user.
          // This can happen if:
          //   - A staff member's Firebase account was created but their hospital
          //     admin hasn't provisioned them in MongoDB yet.
          //   - A leftover Firebase account from a failed registration.
          // Return a clear error so the frontend can show a helpful message.
          throw ApiError.notFound(
            "No Medicure AI account found for this email address. " +
            "If you are a staff member, ask your Hospital Admin to create your account first."
          );
        }

        // Validate the role.
        const validRoles = [
          "super_admin", "hospital_admin", "doctor", "nurse",
          "patient", "laboratory_staff", "pharmacist", "caregiver",
        ];
        // Canonicalise legacy aliases (e.g. lab_staff) before validation/storage.
        const canonicalRequested = role === "lab_staff" ? "laboratory_staff" : role;
        const safeRole = validRoles.includes(canonicalRequested) ? canonicalRequested : null;
        if (!safeRole) throw ApiError.badRequest("Invalid or missing role for registration");

        // Super Admin and Hospital Admin cannot self-register via Firebase
        // (hospital_admin is allowed only when hospitalName is provided).
        if (safeRole === "super_admin") {
          throw ApiError.forbidden(
            "Super Admin accounts cannot be created via self-registration."
          );
        }

        // For hospital_admin self-registration, create the hospital first.
        let resolvedHospitalId;
        if (safeRole === "hospital_admin" && hospitalName) {
          const existingHospital = await Hospital.findOne({ registrationNumber: hospitalRegNumber });
          if (existingHospital) {
            throw ApiError.conflict("A hospital with that registration number already exists");
          }
          const hospital = await Hospital.create({
            name: hospitalName,
            registrationNumber: hospitalRegNumber,
            status: "pending",
          });
          resolvedHospitalId = hospital._id;
        }

        const derivedPassword = await hashPassword(
          uid + (process.env.JWT_ACCESS_SECRET || "firebase-derived-password-salt")
        );

        // Staff roles (doctor, nurse, laboratory_staff, pharmacist) created via
        // self-registration start as "pending" until a Hospital Admin approves.
        const staffRoles = ["doctor", "nurse", "laboratory_staff", "pharmacist"];
        const initialStatus = staffRoles.includes(safeRole) ? "pending" : "active";

        user = await User.create({
          name:        resolvedName,
          email:       email.toLowerCase(),
          password:    derivedPassword,
          phone:       phone || undefined,
          role:        safeRole,
          firebaseUid: uid,
          hospitalId:  safeRole === "hospital_admin" ? resolvedHospitalId : undefined,
          status:      initialStatus,
        });

        if (safeRole === "hospital_admin" && resolvedHospitalId) {
          await Hospital.findByIdAndUpdate(resolvedHospitalId, { hospitalAdminId: user._id });
        }

        if (safeRole === "patient") {
          await Patient.create({ userId: user._id });
        }

        if (
          staffRoles.concat(["hospital_admin"]).includes(safeRole) &&
          resolvedHospitalId
        ) {
          await HospitalMembership.create({
            userId:     user._id,
            hospitalId: resolvedHospitalId,
            role:       safeRole,
            status:     safeRole === "hospital_admin" ? "active" : "inactive",
            addedBy:    user._id,
          });
        }

        await auditService.log({
          actorId:    user._id,
          actorRole:  user.role,
          action:     "auth.firebase.register",
          targetType: "user",
          targetId:   user._id,
          meta:       { email, provider: "firebase", uid, role: safeRole },
        });

        console.log(
          `[firebaseAuth] New user registered: ${email} ` +
          `(role: ${safeRole}, status: ${initialStatus})`
        );
      }
    }

    // ── 3. Log sign-in ─────────────────────────────────────────────────────
    await auditService.log({
      actorId:    user._id,
      actorRole:  user.role,
      action:     "auth.firebase.login",
      targetType: "user",
      targetId:   user._id,
      ip:         req.ip,
    });

    res.json({ success: true, user: user.toJSON() });
  } catch (err) {
    next(err);
  }
};
