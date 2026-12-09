import { describe, it, expect } from "vitest";
import { api, registerUser, setupHospitalAndAdmin } from "./api.js";

describe("Consent API", () => {
  it("lets a patient grant consent and a doctor reads records only with consent", async () => {
    const { hospital, admin } = await setupHospitalAndAdmin();
    const patient = await registerUser({ email: "c-pt@test.in", role: "patient" });

    // Create a patient profile + a medical record for the patient.
    const { MedicalRecord } = await import("../models/MedicalRecord.js");
    await MedicalRecord.create({ patientId: patient.user._id, type: "report", title: "Blood test" });

    // Register a doctor in the hospital.
    const doctor = await registerUser({ name: "Dr C", email: "c-doc@test.in", role: "doctor" });
    const { User } = await import("../models/User.js");
    await User.findByIdAndUpdate(doctor.user._id, { hospitalId: hospital._id });
    await api.post("/api/doctors").set(admin.auth()).send({ userId: doctor.user._id, hospitalId: hospital._id }).expect(201);

    // The patient does not yet have a patient document via /me — get its id by listing patients.
    const ptList = await api.get("/api/patients").set(patient.auth()).expect(200);
    const patientDoc = ptList.body.items.find((p) => String(p.userId?._id ?? p.userId) === String(patient.user._id));
    expect(patientDoc).toBeTruthy();

    // Without consent, doctor cannot read the patient's records.
    await api.get(`/api/patients/${patientDoc._id}/records`).set(doctor.auth()).expect(403);

    // Patient grants consent to the hospital.
    const grant = await api
      .post("/api/consents")
      .set(patient.auth())
      .send({
        grantedToType: "hospital",
        hospitalId: hospital._id,
        role: "doctor",
        purpose: "Cardiology consultation",
        scope: ["records"],
        expiresAt: "2027-01-01",
      })
      .expect(201);
    expect(grant.body.consent.status).toBe("active");

    // Now the doctor can read records.
    const recs = await api.get(`/api/patients/${patientDoc._id}/records`).set(doctor.auth()).expect(200);
    expect(recs.body.items.length).toBe(1);

    // Revoke and confirm access is blocked again.
    await api.patch(`/api/consents/${grant.body.consent._id}/revoke`).set(patient.auth()).expect(200);
    await api.get(`/api/patients/${patientDoc._id}/records`).set(doctor.auth()).expect(403);
  });
});
