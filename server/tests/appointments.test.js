import { describe, it, expect } from "vitest";
import { api, registerUser, setupHospitalAndAdmin } from "./api.js";

async function registerDoctorInHospital(hospitalId) {
  // Register a doctor user, then create a doctor profile via the admin.
  const doctor = await registerUser({
    name: "Dr Test",
    email: `doc-${Date.now()}@test.in`,
    role: "doctor",
  });
  // Link the doctor user to the hospital.
  const { User } = await import("../models/User.js");
  await User.findByIdAndUpdate(doctor.user._id, { hospitalId });
  return doctor;
}

describe("Appointments API", () => {
  it("lets a patient book an appointment", async () => {
    const { hospital, admin } = await setupHospitalAndAdmin();
    const doctor = await registerDoctorInHospital(hospital._id);

    // Admin creates the doctor profile.
    await api
      .post("/api/doctors")
      .set(admin.auth())
      .send({ userId: doctor.user._id, hospitalId: hospital._id, specialization: "Cardiology" })
      .expect(201);

    const patient = await registerUser({ email: "apt-pt@test.in", role: "patient" });

    const res = await api
      .post("/api/appointments")
      .set(patient.auth())
      .send({
        doctorId: doctor.user._id,
        hospitalId: hospital._id,
        slot: { date: "2026-12-01", startTime: "10:30", endTime: "11:00" },
        reason: "Chest discomfort",
        concernText: "Mild pain for 3 days",
      })
      .expect(201);

    expect(res.body.appointment.status).toBe("pending");
    expect(res.body.appointment.patientId).toBeTruthy();
  });

  it("lets a doctor confirm an appointment and patient only cancel", async () => {
    const { hospital, admin } = await setupHospitalAndAdmin();
    const doctor = await registerDoctorInHospital(hospital._id);
    await api
      .post("/api/doctors")
      .set(admin.auth())
      .send({ userId: doctor.user._id, hospitalId: hospital._id })
      .expect(201);

    const patient = await registerUser({ email: "apt-pt2@test.in", role: "patient" });
    const bookRes = await api
      .post("/api/appointments")
      .set(patient.auth())
      .send({
        doctorId: doctor.user._id,
        hospitalId: hospital._id,
        slot: { date: "2026-12-02", startTime: "12:00", endTime: "12:30" },
      })
      .expect(201);
    const apptId = bookRes.body.appointment._id;

    // Patient may not confirm.
    await api
      .patch(`/api/appointments/${apptId}/status`)
      .set(patient.auth())
      .send({ status: "confirmed" })
      .expect(403);

    // Doctor may confirm.
    const res = await api
      .patch(`/api/appointments/${apptId}/status`)
      .set(doctor.auth())
      .send({ status: "confirmed" })
      .expect(200);
    expect(res.body.appointment.status).toBe("confirmed");
  });

  it("shows a patient only their own appointments", async () => {
    const { hospital, admin } = await setupHospitalAndAdmin();
    const doctor = await registerDoctorInHospital(hospital._id);
    await api.post("/api/doctors").set(admin.auth()).send({ userId: doctor.user._id, hospitalId: hospital._id }).expect(201);

    const p1 = await registerUser({ email: "own1@test.in", role: "patient" });
    const p2 = await registerUser({ email: "own2@test.in", role: "patient" });
    await api.post("/api/appointments").set(p1.auth()).send({ doctorId: doctor.user._id, hospitalId: hospital._id, slot: { date: "2026-12-03", startTime: "09:00", endTime: "09:30" } }).expect(201);
    await api.post("/api/appointments").set(p2.auth()).send({ doctorId: doctor.user._id, hospitalId: hospital._id, slot: { date: "2026-12-03", startTime: "09:30", endTime: "10:00" } }).expect(201);

    const res = await api.get("/api/appointments").set(p1.auth()).expect(200);
    expect(res.body.items.length).toBe(1);
  });
});
