import request from "supertest";
import createApp from "../app.js";
import { User } from "../models/User.js";
import { hashPassword } from "../utils/hash.js";
import { signAccessToken, signRefreshToken, tokenPayloadFor } from "../utils/jwt.js";

const app = createApp();

export const api = request(app);

const SELF_REGISTER_ROLES = ["patient", "caregiver", "hospital_admin", "super_admin"];

/**
 * Create a user for tests. Self-registerable roles go through the real
 * /auth/register API. Staff roles (doctor/nurse/laboratory_staff/pharmacist) are
 * created directly in the DB, since by design staff are added by a hospital
 * admin rather than self-registering.
 */
export async function registerUser(overrides = {}) {
  const email = overrides.email || `user-${Date.now()}-${Math.random().toString(36).slice(2)}@test.in`;
  const payload = {
    name: "Test User",
    email,
    password: "Password@123",
    role: "patient",
    ...overrides,
  };

  let user, accessToken, refreshToken;

  if (SELF_REGISTER_ROLES.includes(payload.role)) {
    const res = await api.post("/api/auth/register").send(payload).expect(201);
    user = res.body.user;
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  } else {
    const doc = await User.create({
      name: payload.name,
      email: payload.email,
      password: await hashPassword(payload.password),
      role: payload.role,
      hospitalId: payload.hospitalId,
      status: "active",
    });
    const p = tokenPayloadFor(doc);
    accessToken = signAccessToken(p);
    refreshToken = signRefreshToken(p);
    user = doc.toJSON();
  }

  return {
    user,
    accessToken,
    refreshToken,
    auth() {
      return { Authorization: `Bearer ${accessToken}` };
    },
  };
}

/**
 * Register a hospital + hospital admin (super admin creates hospital first,
 * then a hospital_admin registers against it).
 */
export async function setupHospitalAndAdmin() {
  const superAdmin = await registerUser({
    name: "Super Admin",
    email: "sa@test.in",
    role: "super_admin",
  });

  const hospitalRes = await api
    .post("/api/hospitals")
    .set(superAdmin.auth())
    .send({ name: "Test Hospital", registrationNumber: "REG-1", status: "approved" })
    .expect(201);

  const hospital = hospitalRes.body.hospital;

  const admin = await registerUser({
    name: "Hospital Admin",
    email: "admin-h@test.in",
    role: "hospital_admin",
    hospitalId: hospital._id,
  });

  return { superAdmin, hospital, admin };
}
