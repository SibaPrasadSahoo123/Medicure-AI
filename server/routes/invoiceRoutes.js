import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { listInvoices, getInvoice } from "../controllers/invoiceController.js";

const router = Router();

router.get("/", protect, listInvoices);
router.get("/:id", protect, getInvoice);

export default router;
