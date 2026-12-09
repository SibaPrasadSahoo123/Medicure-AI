import { describe, it, expect } from "vitest";
import { api, registerUser, setupHospitalAndAdmin } from "./api.js";

describe("Role-based access control", () => {
  it("blocks hospital approval by a non-super-admin", async () => {
    const { hospital, admin } = await setupHospitalAndAdmin();
    const res = await api
      .patch(`/api/hospitals/${hospital._id}/approve`)
      .set(admin.auth())
      .expect(403);
    expect(res.body.success).toBe(false);
  });

  it("allows hospital approval by a super admin", async () => {
    const { superAdmin, hospital } = await setupHospitalAndAdmin();
    const res = await api
      .patch(`/api/hospitals/${hospital._id}/approve`)
      .set(superAdmin.auth())
      .expect(200);
    expect(res.body.hospital.status).toBe("approved");
  });

  it("blocks prescription creation by a patient", async () => {
    const patient = await registerUser({ email: "rx-pt@test.in", role: "patient" });
    const res = await api
      .post("/api/prescriptions")
      .set(patient.auth())
      .send({ patientId: patient.user._id, hospitalId: "000000000000000000000000", items: [{ medicineName: "Paracetamol" }] })
      .expect(403);
    expect(res.body.success).toBe(false);
  });

  it("blocks audit logs for a non-super-admin", async () => {
    const patient = await registerUser({ email: "audit-pt@test.in", role: "patient" });
    await api.get("/api/audit-logs").set(patient.auth()).expect(403);
  });

  it("allows audit logs for a super admin", async () => {
    const sa = await registerUser({ email: "audit-sa@test.in", role: "super_admin" });
    const res = await api.get("/api/audit-logs").set(sa.auth()).expect(200);
    expect(res.body.success).toBe(true);
  });
});
