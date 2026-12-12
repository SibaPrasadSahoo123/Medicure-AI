import { describe, it, expect } from "vitest";
import { api, registerUser, setupHospitalAndAdmin } from "./api.js";
import { Prescription } from "../models/Prescription.js";
import { PrescriptionItem } from "../models/PrescriptionItem.js";
import { Medicine } from "../models/Medicine.js";

/**
 * Seed a full pharmacy scenario. The test harness clears the DB before
 * every test (tests/setupFiles.js), so each test re-seeds what it needs.
 */
async function seed() {
  const { hospital, admin } = await setupHospitalAndAdmin();

  const pharmacist = await registerUser({
    name: "Pharma Staff",
    email: "pharm@test.in",
    role: "pharmacist",
    hospitalId: hospital._id,
  });

  const patient = await registerUser({ email: "pharm-pt@test.in", role: "patient" });

  const doctor = await registerUser({
    name: "Dr Rx",
    email: "pharm-doc@test.in",
    role: "doctor",
    hospitalId: hospital._id,
  });

  // Approved prescription with two line items
  const rx = await Prescription.create({
    patientId: patient.user._id,
    doctorId: doctor.user._id,
    hospitalId: hospital._id,
    status: "approved",
  });

  const items = await PrescriptionItem.create([
    {
      prescriptionId: rx._id,
      medicineName: "Amoxicillin 500mg",
      dosage: "500mg",
      frequency: "3x daily",
      duration: "7 days",
      quantity: 21,
    },
    {
      prescriptionId: rx._id,
      medicineName: "Paracetamol 500mg",
      dosage: "500mg",
      frequency: "2x daily",
      duration: "5 days",
      quantity: 10,
    },
  ]);

  const amox = await Medicine.create({
    hospitalId: hospital._id,
    name: "Amoxicillin 500mg",
    brandName: "Mox",
    genericName: "Amoxicillin",
    category: "Antibiotic",
    unit: "capsule",
    stockQty: 100,
    lowStockThreshold: 20,
    batchNumber: "B-2026-01",
    expiryDate: new Date("2028-06-30"),
    price: 13,
    gstPercent: 12,
    requiresPrescription: true,
  });

  return { hospital, admin, pharmacist, patient, doctor, rx, items, amox };
}

/** Dispense helper — full prescription (both items). Returns the supertest request. */
function dispenseAll(api, pharmacist, rx, items, amox) {
  return api
    .post("/api/pharmacy/dispense")
    .set(pharmacist.auth())
    .send({
      prescriptionId: String(rx._id),
      items: [
        {
          prescriptionItemId: String(items[0]._id),
          medicineName: "Amoxicillin 500mg",
          medicineId: amox._id,
          quantityDispensed: 21,
        },
        {
          prescriptionItemId: String(items[1]._id),
          medicineName: "Paracetamol 500mg",
          quantityDispensed: 10,
        },
      ],
      notes: "Full dispense",
    });
}

describe("Pharmacy API (7.1–7.5)", () => {
  // ── 7.1 Inventory CRUD ─────────────────────────────────────────
  it("creates, lists, updates, and deletes medicines", async () => {
    const { pharmacist, amox } = await seed();

    // Duplicate rejected
    await api
      .post("/api/pharmacy/inventory")
      .set(pharmacist.auth())
      .send({ name: "Amoxicillin 500mg", stockQty: 5 })
      .expect(409);

    // Create a second medicine
    const par = await api
      .post("/api/pharmacy/inventory")
      .set(pharmacist.auth())
      .send({
        name: "Paracetamol 500mg",
        category: "Analgesic",
        unit: "tablet",
        stockQty: 50,
        price: 2,
        gstPercent: 5,
        requiresPrescription: false,
      })
      .expect(201);
    expect(par.body.medicine.stockQty).toBe(50);

    // Search finds it
    const search = await api
      .get("/api/pharmacy/inventory")
      .set(pharmacist.auth())
      .query({ search: "paracetamol" })
      .expect(200);
    expect(search.body.items.some((m) => m._id === par.body.medicine._id)).toBe(true);

    // List with low-stock filter
    const low = await api
      .get("/api/pharmacy/inventory")
      .set(pharmacist.auth())
      .query({ lowStock: "true" })
      .expect(200);
    expect(low.body.items.some((m) => m._id === amox._id)).toBe(false); // 100 > 20 threshold

    // Update price
    const updated = await api
      .patch(`/api/pharmacy/inventory/${amox._id}`)
      .set(pharmacist.auth())
      .send({ price: 13.5 })
      .expect(200);
    expect(updated.body.medicine.price).toBe(13.5);

    // Stock adjust
    const adj = await api
      .patch(`/api/pharmacy/inventory/${amox._id}/stock`)
      .set(pharmacist.auth())
      .send({ adjustment: 50, reason: "New batch" })
      .expect(200);
    expect(adj.body.medicine.stockQty).toBe(150);

    // Cannot go below zero
    await api
      .patch(`/api/pharmacy/inventory/${amox._id}/stock`)
      .set(pharmacist.auth())
      .send({ adjustment: -1000 })
      .expect(400);

    // Stats
    const stats = await api
      .get("/api/pharmacy/inventory/stats")
      .set(pharmacist.auth())
      .expect(200);
    expect(stats.body.stats.totalMedicines).toBe(2);
    expect(stats.body.stats.totalStock).toBe(200); // 150 + 50

    // Delete
    await api
      .delete(`/api/pharmacy/inventory/${par.body.medicine._id}`)
      .set(pharmacist.auth())
      .expect(200);
  });

  // ── 7.2 Prescriptions read-only + connected patient/doctor ──────
  it("lists authorised prescriptions with patient + doctor populated and line items", async () => {
    const { pharmacist, rx } = await seed();

    const list = await api
      .get("/api/pharmacy/prescriptions")
      .set(pharmacist.auth())
      .expect(200);
    const populated = list.body.items.find((r) => String(r._id) === String(rx._id));
    expect(populated).toBeTruthy();
    expect(populated.patientId.name).toBeTruthy();
    expect(populated.doctorId.name).toBeTruthy();

    const detail = await api
      .get(`/api/pharmacy/prescriptions/${rx._id}`)
      .set(pharmacist.auth())
      .expect(200);
    expect(detail.body.items.length).toBe(2);
    expect(detail.body.items[0].dosage).toBe("500mg");
    expect(detail.body.items[0].frequency).toBe("3x daily");
    expect(detail.body.items[0].duration).toBe("7 days");
    expect(detail.body.items[0].quantity).toBe(21);
  });

  // ── 7.3 Dispensing flow ─────────────────────────────────────────
  it("dispenses medicines, deducts stock, creates invoice with GST, and notifies the patient", async () => {
    const { pharmacist, patient, rx, items, amox } = await seed();

    const res = await dispenseAll(api, pharmacist, rx, items, amox);
    if (res.status !== 200) console.log("DISPENSE ERROR:", res.status, JSON.stringify(res.body, null, 2));
    expect(res.status).toBe(200);
    const dispenseRes = res;

    // Prescription fully dispensed
    expect(dispenseRes.body.prescription.status).toBe("dispensed");

    // Invoice: unique number, GST math (21 × 13 = 273, GST 12% = 32.76)
    const invoice = dispenseRes.body.invoice;
    expect(invoice.invoiceNumber).toMatch(/^INV-\d{4}-\d{6}$/);
    expect(invoice.subtotal).toBeCloseTo(273, 2);
    expect(invoice.gstAmount).toBeCloseTo(32.76, 2);
    expect(invoice.totalAmount).toBeCloseTo(305.76, 2);

    // Stock deducted
    const med = await api
      .get(`/api/pharmacy/inventory/${amox._id}`)
      .set(pharmacist.auth())
      .expect(200);
    expect(med.body.medicine.stockQty).toBe(100 - 21);

    // Dispensing record with pharmacist info
    expect(dispenseRes.body.record.status).toBe("dispensed");
    expect(String(dispenseRes.body.record.pharmacistId._id ?? dispenseRes.body.record.pharmacistId)).toBe(
      String(pharmacist.user._id)
    );

    // Patient notification sent (7.5)
    const notifs = await api
      .get("/api/notifications")
      .set(patient.auth())
      .expect(200);
    expect(notifs.body.items.some((n) => n.type === "pharmacy.dispensed")).toBe(true);
  });

  it("prevents duplicate dispensing of the same prescription", async () => {
    const { pharmacist, rx, items, amox } = await seed();

    await dispenseAll(api, pharmacist, rx, items, amox).expect(200);
    await dispenseAll(api, pharmacist, rx, items, amox).expect(409);
  });

  it("rejects dispensing a non-approved prescription", async () => {
    const { pharmacist, patient, doctor, hospital } = await seed();

    const createdRx = await Prescription.create({
      patientId: patient.user._id,
      doctorId: doctor.user._id,
      hospitalId: hospital._id,
      status: "created", // not approved
    });
    const pItem = await PrescriptionItem.create({
      prescriptionId: createdRx._id,
      medicineName: "Cetirizine 10mg",
      quantity: 5,
    });

    const res = await api
      .post("/api/pharmacy/dispense")
      .set(pharmacist.auth())
      .send({
        prescriptionId: String(createdRx._id),
        items: [
          { prescriptionItemId: String(pItem._id), medicineName: "Cetirizine 10mg", quantityDispensed: 5 },
        ],
      })
      .expect(400);
    expect(res.body.message).toMatch(/approved/i);
  });

  it("rejects dispensing when stock is insufficient and leaves stock unchanged", async () => {
    const { pharmacist, patient, doctor, hospital, amox } = await seed();

    const createdRx = await Prescription.create({
      patientId: patient.user._id,
      doctorId: doctor.user._id,
      hospitalId: hospital._id,
      status: "approved",
    });
    const pItem = await PrescriptionItem.create({
      prescriptionId: createdRx._id,
      medicineName: "Amoxicillin 500mg",
      quantity: 500, // way above stock
    });

    const res = await api
      .post("/api/pharmacy/dispense")
      .set(pharmacist.auth())
      .send({
        prescriptionId: String(createdRx._id),
        items: [
          { prescriptionItemId: String(pItem._id), medicineName: "Amoxicillin 500mg", medicineId: amox._id, quantityDispensed: 500 },
        ],
      })
      .expect(400);
    expect(res.body.message).toMatch(/insufficient stock/i);

    const after = await Medicine.findById(amox._id);
    expect(after.stockQty).toBe(100);
  });

  it("rejects dispensing expired medicine", async () => {
    const { pharmacist, patient, doctor, hospital } = await seed();

    const med = await Medicine.create({
      hospitalId: hospital._id,
      name: "Old Antibiotic",
      stockQty: 100,
      price: 5,
      expiryDate: new Date("2020-01-01"),
    });

    const createdRx = await Prescription.create({
      patientId: patient.user._id,
      doctorId: doctor.user._id,
      hospitalId: hospital._id,
      status: "approved",
    });
    const pItem = await PrescriptionItem.create({
      prescriptionId: createdRx._id,
      medicineName: "Old Antibiotic",
      quantity: 10,
    });

    const res = await api
      .post("/api/pharmacy/dispense")
      .set(pharmacist.auth())
      .send({
        prescriptionId: String(createdRx._id),
        items: [
          { prescriptionItemId: String(pItem._id), medicineName: "Old Antibiotic", medicineId: med._id, quantityDispensed: 10 },
        ],
      })
      .expect(400);
    expect(res.body.message).toMatch(/expired/i);
  });

  // ── 7.4 Invoices ───────────────────────────────────────────────
  it("lists pharmacy invoices with line items and marks them paid", async () => {
    const { pharmacist, rx, items, amox } = await seed();
    await dispenseAll(api, pharmacist, rx, items, amox).expect(200);

    const list = await api
      .get("/api/pharmacy/invoices")
      .set(pharmacist.auth())
      .expect(200);
    expect(list.body.items.length).toBeGreaterThan(0);
    const invId = list.body.items[0]._id;

    const detail = await api
      .get(`/api/pharmacy/invoices/${invId}`)
      .set(pharmacist.auth())
      .expect(200);
    expect(detail.body.items.length).toBe(2);
    expect(detail.body.items[0].description).toBeTruthy();
    expect(detail.body.invoice.prescriptionId).toBeTruthy();

    const paid = await api
      .patch(`/api/pharmacy/invoices/${invId}/pay`)
      .set(pharmacist.auth())
      .send({})
      .expect(200);
    expect(paid.body.invoice.status).toBe("paid");
    expect(paid.body.invoice.paidAt).toBeTruthy();

    // Double pay rejected
    await api
      .patch(`/api/pharmacy/invoices/${invId}/pay`)
      .set(pharmacist.auth())
      .send({})
      .expect(400);
  });

  // ── 7.5 Dispensing history ─────────────────────────────────────
  it("shows dispensing history with pharmacist info, filterable by patient", async () => {
    const { pharmacist, patient, rx, items, amox } = await seed();
    await dispenseAll(api, pharmacist, rx, items, amox).expect(200);

    const history = await api
      .get("/api/pharmacy/dispensing")
      .set(pharmacist.auth())
      .query({ patientId: String(patient.user._id) })
      .expect(200);
    expect(history.body.items.length).toBeGreaterThan(0);
    expect(history.body.items[0].pharmacistId.name).toBeTruthy();
    expect(history.body.items[0].status).toBe("dispensed");

    // Filter by medicine name
    const byMed = await api
      .get("/api/pharmacy/dispensing")
      .set(pharmacist.auth())
      .query({ medicine: "Amoxicillin" })
      .expect(200);
    expect(byMed.body.items.length).toBeGreaterThan(0);
    byMed.body.items.forEach((r) => {
      expect(r.items.some((i) => /amoxicillin/i.test(i.medicineName))).toBe(true);
    });

    // No match for a medicine that was never dispensed
    const none = await api
      .get("/api/pharmacy/dispensing")
      .set(pharmacist.auth())
      .query({ medicine: "Nonexistent" })
      .expect(200);
    expect(none.body.items.length).toBe(0);
  });

  it("lets patients see their own dispensing history but not others'", async () => {
    const { pharmacist, patient, rx, items, amox } = await seed();
    await dispenseAll(api, pharmacist, rx, items, amox).expect(200);

    const mine = await api
      .get("/api/pharmacy/my/dispensing")
      .set(patient.auth())
      .expect(200);
    expect(mine.body.items.length).toBeGreaterThan(0);
    expect(mine.body.items[0].items[0].medicineName).toBeTruthy();

    const other = await registerUser({ email: "pharm-pt2@test.in", role: "patient" });
    const theirs = await api
      .get("/api/pharmacy/my/dispensing")
      .set(other.auth())
      .expect(200);
    expect(theirs.body.items.length).toBe(0);
  });

  it("lets patients view their pharmacy invoices", async () => {
    const { pharmacist, patient, rx, items, amox } = await seed();
    await dispenseAll(api, pharmacist, rx, items, amox).expect(200);

    const bills = await api
      .get("/api/invoices")
      .set(patient.auth())
      .expect(200);
    expect(bills.body.items.length).toBe(1);
    expect(bills.body.items[0].invoiceNumber).toMatch(/^INV-\d{4}-\d{6}$/);

    const detail = await api
      .get(`/api/invoices/${bills.body.items[0]._id}`)
      .set(patient.auth())
      .expect(200);
    expect(detail.body.items.length).toBe(2);
  });

  it("blocks unauthorised roles from pharmacy routes", async () => {
    await seed();
    const stranger = await registerUser({ email: "pharm-rand@test.in", role: "patient" });
    await api
      .get("/api/pharmacy/inventory")
      .set(stranger.auth())
      .expect(403);
    await api
      .post("/api/pharmacy/dispense")
      .set(stranger.auth())
      .send({})
      .expect(403);
  });
});
