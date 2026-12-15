import { connectDB, disconnectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { Hospital } from "../models/Hospital.js";
import { Patient } from "../models/Patient.js";
import { Department } from "../models/Department.js";
import { Doctor } from "../models/Doctor.js";
import { DoctorSchedule } from "../models/DoctorSchedule.js";
import { HospitalMembership } from "../models/HospitalMembership.js";
import { Appointment } from "../models/Appointment.js";
import { Consultation } from "../models/Consultation.js";
import { Prescription } from "../models/Prescription.js";
import { PrescriptionItem } from "../models/PrescriptionItem.js";
import { LabOrder } from "../models/LabOrder.js";
import { LabResult } from "../models/LabResult.js";
import { PatientConsent } from "../models/PatientConsent.js";
import { Notification } from "../models/Notification.js";
import { Medicine } from "../models/Medicine.js";
import { Invoice } from "../models/Invoice.js";
import { InvoiceItem } from "../models/InvoiceItem.js";
import { DispensingRecord } from "../models/DispensingRecord.js";
import { Caregiver } from "../models/Caregiver.js";
import { hashPassword } from "../utils/hash.js";

const DEMO_PASSWORD = "Demo@1234";

const SEED_USERS = [
  { name: "Arjun Mehta", email: "superadmin@medicure.ai", role: "super_admin" },
  { name: "Dr. Priya Nair", email: "admin@carehospital.in", role: "hospital_admin" },
  { name: "Dr. Ravi Kumar", email: "doctor@carehospital.in", role: "doctor" },
  { name: "Sita Pattnaik", email: "nurse@carehospital.in", role: "nurse" },
  { name: "Manas Mohanty", email: "patient@demo.in", role: "patient" },
  { name: "Debasish Das", email: "lab@carehospital.in", role: "laboratory_staff" },
  { name: "Anjali Rao", email: "pharma@carehospital.in", role: "pharmacist" },
  { name: "Kavita Sen", email: "caregiver@demo.in", role: "caregiver" },
];

const MODELS_TO_CLEAR = [
  User, Hospital, Patient, Department, Doctor, DoctorSchedule, HospitalMembership,
  Appointment, Consultation, Prescription, PrescriptionItem,
  LabOrder, LabResult, PatientConsent, Notification, Medicine,
  Invoice, InvoiceItem, Caregiver, DispensingRecord,
];

async function seed() {
  await connectDB();
  console.log("[seed] clearing existing data...");
  await Promise.all(MODELS_TO_CLEAR.map((m) => m.deleteMany({})));

  const hashed = await hashPassword(DEMO_PASSWORD);
  const u = {};
  for (const def of SEED_USERS) {
    u[def.role] = await User.create({ ...def, password: hashed, status: "active" });
  }

  const hospital = await Hospital.create({
    name: "Care Hospital",
    registrationNumber: "CH-BBSR-001",
    status: "approved",
    address: { city: "Bhubaneswar", state: "Odisha", country: "India" },
    contact: { phone: "+910000000002", email: "admin@carehospital.in" },
    superAdminId: u.super_admin._id,
    hospitalAdminId: u.hospital_admin._id,
  });

  // A second hospital (pending) for super admin approvals view.
  await Hospital.create({
    name: "City Diagnostics",
    registrationNumber: "CD-CUTTACK-002",
    status: "pending",
    address: { city: "Cuttack", state: "Odisha" },
  });

  for (const role of ["hospital_admin", "doctor", "nurse", "laboratory_staff", "pharmacist"]) {
    await User.findByIdAndUpdate(u[role]._id, { hospitalId: hospital._id });
  }

  const dept = await Department.create({ name: "Cardiology", hospitalId: hospital._id });
  await Department.create({ name: "General Medicine", hospitalId: hospital._id });

  await Doctor.create({
    userId: u.doctor._id,
    hospitalId: hospital._id,
    departmentId: dept._id,
    specialization: "Cardiology",
    qualifications: "MD, DM Cardiology",
    consultationFee: 600,
  });

  const doctorProfile = await Doctor.findOne({ userId: u.doctor._id });
  for (const day of [1, 2, 3, 4, 5]) { // Mon–Fri
    await DoctorSchedule.create({
      doctorId: doctorProfile._id,
      dayOfWeek: day,
      startTime: "09:00",
      endTime: "13:00",
      slotDurationMin: 30,
      isAvailable: true,
    });
  }

  for (const role of ["hospital_admin", "doctor", "nurse", "laboratory_staff", "pharmacist"]) {
    await HospitalMembership.create({
      userId: u[role]._id,
      hospitalId: hospital._id,
      role,
      status: "active",
      addedBy: u.hospital_admin._id,
    });
  }

  await Patient.create({
    userId: u.patient._id,
    gender: "male",
    bloodGroup: "O+",
    dateOfBirth: new Date("1990-05-12"),
  });

  // Consent: patient authorises the hospital (so doctor/lab/pharmacy can read records).
  const consent = await PatientConsent.create({
    patientId: u.patient._id,
    grantedToType: "hospital",
    hospitalId: hospital._id,
    role: "doctor",
    purpose: "Cardiology consultation and follow-up",
    scope: ["records", "prescriptions", "lab_results"],
    status: "active",
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });

  // Caregiver linkage + consent.
  const cgConsent = await PatientConsent.create({
    patientId: u.patient._id,
    grantedToType: "caregiver",
    grantedToId: u.caregiver._id,
    purpose: "Home medication assistance",
    scope: ["prescriptions", "records"],
    status: "active",
    expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  });
  await Caregiver.create({
    userId: u.caregiver._id,
    patientId: u.patient._id,
    relation: "Daughter",
    authorisedFields: ["medications", "schedules", "status_notes"],
    consentId: cgConsent._id,
    status: "active",
  });

  // Appointments across statuses (past + upcoming).
  const today = new Date();
  const fmt = (d) => d.toISOString().slice(0, 10);
  const appts = await Appointment.insertMany([
    { patientId: u.patient._id, doctorId: u.doctor._id, hospitalId: hospital._id, departmentId: dept._id, slot: { date: today, startTime: "10:30", endTime: "11:00" }, reason: "Chest discomfort", status: "confirmed", createdBy: u.patient._id },
    { patientId: u.patient._id, doctorId: u.doctor._id, hospitalId: hospital._id, departmentId: dept._id, slot: { date: new Date(today.getTime() + 86400000), startTime: "11:15", endTime: "11:45" }, reason: "Follow-up", status: "pending", createdBy: u.patient._id },
    { patientId: u.patient._id, doctorId: u.doctor._id, hospitalId: hospital._id, departmentId: dept._id, slot: { date: new Date(today.getTime() - 86400000), startTime: "12:00", endTime: "12:30" }, status: "completed", createdBy: u.patient._id },
    { patientId: u.patient._id, doctorId: u.doctor._id, hospitalId: hospital._id, departmentId: dept._id, slot: { date: new Date(today.getTime() - 2 * 86400000), startTime: "09:00", endTime: "09:30" }, status: "completed", createdBy: u.patient._id },
  ]);

  // A completed consultation for the first completed appointment.
  const consultation = await Consultation.create({
    appointmentId: appts[2]._id,
    patientId: u.patient._id,
    doctorId: u.doctor._id,
    hospitalId: hospital._id,
    notes: "Patient reports mild chest pain on exertion. Advised ECG and lipid profile.",
    diagnosis: "Suspected stable angina",
    followUpPlan: "Review after lab results in 1 week.",
    status: "completed",
    startedAt: new Date(today.getTime() - 86400000),
    endedAt: new Date(today.getTime() - 86400000 + 1800000),
  });

  // Prescription (approved) with items.
  const rx = await Prescription.create({
    patientId: u.patient._id,
    doctorId: u.doctor._id,
    hospitalId: hospital._id,
    consultationId: consultation._id,
    status: "dispensed",
    approvedBy: u.doctor._id,
    approvedAt: new Date(),
  });
  const rxItems = await PrescriptionItem.insertMany([
    { prescriptionId: rx._id, medicineName: "Aspirin 75mg", dosage: "1 tablet", frequency: "Once daily", duration: "30 days", quantity: 30, instructions: "After food", isDispensed: true },
    { prescriptionId: rx._id, medicineName: "Atorvastatin 10mg", dosage: "1 tablet", frequency: "At night", duration: "30 days", quantity: 30, isDispensed: true },
  ]);

  // A fresh approved prescription awaiting pharmacy dispensing.
  const rx2 = await Prescription.create({
    patientId: u.patient._id,
    doctorId: u.doctor._id,
    hospitalId: hospital._id,
    consultationId: consultation._id,
    status: "approved",
    approvedBy: u.doctor._id,
    approvedAt: new Date(),
  });
  await PrescriptionItem.insertMany([
    { prescriptionId: rx2._id, medicineName: "Metformin 500mg", dosage: "1 tablet", frequency: "Twice daily", duration: "30 days", quantity: 60, instructions: "After meals" },
    { prescriptionId: rx2._id, medicineName: "Omeprazole 20mg", dosage: "1 capsule", frequency: "Once daily", duration: "14 days", quantity: 14, instructions: "Before breakfast" },
  ]);

  // Lab order + completed result.
  const labOrder = await LabOrder.create({
    patientId: u.patient._id,
    doctorId: u.doctor._id,
    hospitalId: hospital._id,
    consultationId: consultation._id,
    testName: "Lipid Profile",
    testCode: "LP-01",
    status: "completed",
    orderedBy: u.doctor._id,
  });
  await LabResult.create({
    labOrderId: labOrder._id,
    patientId: u.patient._id,
    hospitalId: hospital._id,
    resultData: { totalCholesterol: 210, ldl: 138, hdl: 45, triglycerides: 180, unit: "mg/dL" },
    verifiedBy: u.laboratory_staff._id,
    verifiedAt: new Date(),
    status: "sent_to_doctor",
  });
  await LabOrder.create({
    patientId: u.patient._id,
    doctorId: u.doctor._id,
    hospitalId: hospital._id,
    testName: "ECG",
    status: "ordered",
    orderedBy: u.doctor._id,
  });

  // Pharmacy: medicine catalogue with full inventory fields.
  const meds = await Medicine.insertMany([
    { hospitalId: hospital._id, name: "Aspirin 75mg", brandName: "Ecosprin", genericName: "Aspirin", category: "Antiplatelet", unit: "tablet", stockQty: 240, lowStockThreshold: 50, batchNumber: "ASP-2026-04", expiryDate: new Date("2028-03-31"), price: 2, gstPercent: 12, requiresPrescription: true, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Atorvastatin 10mg", brandName: "Storvas", genericName: "Atorvastatin", category: "Cardiac", unit: "tablet", stockQty: 120, lowStockThreshold: 40, batchNumber: "ATV-2026-07", expiryDate: new Date("2027-11-30"), price: 4, gstPercent: 12, requiresPrescription: true, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Metformin 500mg", brandName: "Glycomet", genericName: "Metformin", category: "Antidiabetic", unit: "tablet", stockQty: 6, lowStockThreshold: 30, batchNumber: "MET-2026-02", expiryDate: new Date("2027-08-31"), price: 3, gstPercent: 5, requiresPrescription: true, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Paracetamol 500mg", brandName: "Crocin", genericName: "Paracetamol", category: "Analgesic", unit: "tablet", stockQty: 500, lowStockThreshold: 100, batchNumber: "PCM-2026-09", expiryDate: new Date("2029-01-31"), price: 1.5, gstPercent: 5, requiresPrescription: false, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Amoxicillin 500mg", brandName: "Mox", genericName: "Amoxicillin", category: "Antibiotic", unit: "capsule", stockQty: 85, lowStockThreshold: 25, batchNumber: "AMX-2026-11", expiryDate: new Date("2028-06-30"), price: 13, gstPercent: 12, requiresPrescription: true, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Cetirizine 10mg", brandName: "Zyrtec", genericName: "Cetirizine", category: "Antihistamine", unit: "tablet", stockQty: 200, lowStockThreshold: 50, batchNumber: "CTZ-2025-03", expiryDate: new Date("2026-01-31"), price: 2.5, gstPercent: 5, requiresPrescription: false, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Omeprazole 20mg", brandName: "Prilosec", genericName: "Omeprazole", category: "Gastrointestinal", unit: "capsule", stockQty: 18, lowStockThreshold: 30, batchNumber: "OMP-2026-06", expiryDate: new Date("2028-02-28"), price: 6, gstPercent: 12, requiresPrescription: true, manufacturer: "Acme", isActive: true },
    { hospitalId: hospital._id, name: "Vitamin D3 60000 IU", brandName: "Uprise D3", genericName: "Cholecalciferol", category: "Vitamins & Supplements", unit: "syrup", stockQty: 45, lowStockThreshold: 15, batchNumber: "VTD-2026-01", expiryDate: new Date("2027-05-31"), price: 85, gstPercent: 12, requiresPrescription: false, manufacturer: "Acme", isActive: true },
  ]);
  const asp = meds[0], atv = meds[1];

  const invoice = new Invoice({
    patientId: u.patient._id,
    hospitalId: hospital._id,
    prescriptionId: rx._id,
    type: "pharmacy",
    status: "pending",
    subtotal: 180,
    gstAmount: 21.6,
    totalAmount: 201.6,
    generatedBy: u.pharmacist._id,
  });
  await invoice.save();
  await InvoiceItem.insertMany([
    { invoiceId: invoice._id, description: "Aspirin 75mg", medicineId: asp._id, quantity: 30, unitPrice: 2, gstPercent: 12, gstAmount: 7.2, amount: 60, totalAmount: 67.2, refId: String(rx._id) },
    { invoiceId: invoice._id, description: "Atorvastatin 10mg", medicineId: atv._id, quantity: 30, unitPrice: 4, gstPercent: 12, gstAmount: 14.4, amount: 120, totalAmount: 134.4, refId: String(rx._id) },
  ]);

  // A completed dispensing record for history (past dispense).
  await DispensingRecord.create({
    prescriptionId: rx._id,
    patientId: u.patient._id,
    hospitalId: hospital._id,
    invoiceId: invoice._id,
    pharmacistId: u.pharmacist._id,
    status: "dispensed",
    items: [
      { prescriptionItemId: rxItems[0]._id, medicineId: asp._id, medicineName: "Aspirin 75mg", quantityRequested: 30, quantityDispensed: 30, unitPrice: 2, isDispensed: true },
      { prescriptionItemId: rxItems[1]._id, medicineId: atv._id, medicineName: "Atorvastatin 10mg", quantityRequested: 30, quantityDispensed: 30, unitPrice: 4, isDispensed: true },
    ],
    totalAmount: 201.6,
    notes: "Seeded demo dispense",
  });

  // Notifications for the patient.
  await Notification.create({ userId: u.patient._id, type: "appointment.status", title: "Appointment confirmed", message: "Your appointment for today 10:30 is confirmed.", link: "/app/patient" });
  await Notification.create({ userId: u.patient._id, type: "lab.result", title: "Lab result ready", message: "Your Lipid Profile result is available.", link: "/app/patient" });
  await Notification.create({ userId: u.doctor._id, type: "appointment.new", title: "New appointment", message: "A follow-up was booked.", link: "/app/doctor" });

  console.log(`[seed] done. Demo password for all accounts: ${DEMO_PASSWORD}`);
  for (const def of SEED_USERS) console.log(`   ${def.role.padEnd(14)} ${def.email}`);
  await disconnectDB();
}

seed().catch((err) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});
