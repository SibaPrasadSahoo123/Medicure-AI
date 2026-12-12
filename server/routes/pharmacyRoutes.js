import { Router } from "express";
import { protect }       from "../middleware/auth.js";
import { requireRole }   from "../middleware/rbac.js";
import { validateBody }  from "../middleware/validate.js";
import {
  medicineSchema,
  medicineUpdateSchema,
  stockAdjustSchema,
  dispenseV2Schema,
  cancelDispensingSchema,
  markPaidSchema,
} from "../validators/schemas.js";

import {
  // Inventory
  listMedicines,
  getMedicine,
  createMedicine,
  updateMedicine,
  deleteMedicine,
  adjustStock,
  getInventoryStats,

  // Prescriptions
  listPharmacyPrescriptions,
  getPharmacyPrescription,
  prescriptionStats,

  // Dispensing
  dispense,
  listDispensingRecords,
  getDispensingRecord,
  cancelDispensing,

  // Invoices
  listPharmacyInvoices,
  getPharmacyInvoice,
  markInvoicePaid,
  invoiceStats,

  // Patient-facing
  myDispensingHistory,
} from "../controllers/pharmacyController.js";

const router = Router();

// All pharmacy routes require authentication + pharmacist / admin role
const auth     = [protect, requireRole("pharmacist", "hospital_admin", "super_admin")];
const authWrite = auth; // same guards for write operations

// ── Inventory ─────────────────────────────────────────────────────
router.get   ("/inventory/stats",        ...auth,       getInventoryStats);
router.get   ("/inventory",              ...auth,       listMedicines);
router.get   ("/inventory/:id",          ...auth,       getMedicine);
router.post  ("/inventory",              ...authWrite,  validateBody(medicineSchema),       createMedicine);
router.patch ("/inventory/:id",          ...authWrite,  validateBody(medicineUpdateSchema), updateMedicine);
router.delete("/inventory/:id",          ...authWrite,  deleteMedicine);
router.patch ("/inventory/:id/stock",    ...authWrite,  validateBody(stockAdjustSchema),    adjustStock);

// ── Prescriptions ─────────────────────────────────────────────────
router.get("/prescriptions/stats", ...auth, prescriptionStats);
router.get("/prescriptions",     ...auth, listPharmacyPrescriptions);
router.get("/prescriptions/:id", ...auth, getPharmacyPrescription);

// ── Dispensing ────────────────────────────────────────────────────
router.post  ("/dispense",             ...authWrite, validateBody(dispenseV2Schema),     dispense);
router.get   ("/dispensing",           ...auth,      listDispensingRecords);
router.get   ("/dispensing/:id",       ...auth,      getDispensingRecord);
router.patch ("/dispensing/:id/cancel",...authWrite, validateBody(cancelDispensingSchema), cancelDispensing);

// ── Invoices ──────────────────────────────────────────────────────
router.get  ("/invoices/stats",    ...auth,      invoiceStats);
router.get  ("/invoices",          ...auth,      listPharmacyInvoices);
router.get  ("/invoices/:id",      ...auth,      getPharmacyInvoice);
router.patch("/invoices/:id/pay",  ...authWrite, validateBody(markPaidSchema), markInvoicePaid);

// ── Patient-facing (7.5) ──────────────────────────────────────────
router.get("/my/dispensing", protect, requireRole("patient"), myDispensingHistory);

export default router;
