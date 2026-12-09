import { describe, it, expect } from "vitest";
import { api, registerUser, setupHospitalAndAdmin } from "./api.js";

describe("Hospitals API", () => {
  it("lets a super admin create a hospital", async () => {
    const sa = await registerUser({ email: "h-sa@test.in", role: "super_admin" });
    const res = await api
      .post("/api/hospitals")
      .set(sa.auth())
      .send({ name: "City Hospital", registrationNumber: "REG-CITY-1" })
      .expect(201);
    expect(res.body.hospital.name).toBe("City Hospital");
    expect(res.body.hospital.status).toBe("pending");
  });

  it("blocks hospital creation by a patient", async () => {
    const patient = await registerUser({ email: "h-pt@test.in", role: "patient" });
    await api
      .post("/api/hospitals")
      .set(patient.auth())
      .send({ name: "X", registrationNumber: "X1" })
      .expect(403);
  });

  it("lists hospitals", async () => {
    await setupHospitalAndAdmin();
    const sa = await registerUser({ email: "list-sa@test.in", role: "super_admin" });
    const res = await api.get("/api/hospitals").set(sa.auth()).expect(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
  });

  it("filters hospitals by status", async () => {
    const { superAdmin } = await setupHospitalAndAdmin();
    await api
      .post("/api/hospitals")
      .set(superAdmin.auth())
      .send({ name: "Pending Hospital", registrationNumber: "REG-P-1" })
      .expect(201);
    const res = await api
      .get("/api/hospitals?status=pending")
      .set(superAdmin.auth())
      .expect(200);
    expect(res.body.items.every((h) => h.status === "pending")).toBe(true);
  });

  it("updates and approves a hospital", async () => {
    const { superAdmin, hospital } = await setupHospitalAndAdmin();
    await api
      .put(`/api/hospitals/${hospital._id}`)
      .set(superAdmin.auth())
      .send({ address: { city: "Bhubaneswar" } })
      .expect(200);
    const res = await api
      .patch(`/api/hospitals/${hospital._id}/approve`)
      .set(superAdmin.auth())
      .expect(200);
    expect(res.body.hospital.status).toBe("approved");
  });
});
