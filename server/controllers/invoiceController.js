import { Invoice } from "../models/Invoice.js";
import { InvoiceItem } from "../models/InvoiceItem.js";
import { ApiError } from "../utils/ApiError.js";
import { paginate } from "../utils/paginate.js";

export const listInvoices = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "patient") filter.patientId = req.user._id;
    else if (req.user.hospitalId) filter.hospitalId = req.user.hospitalId;
    if (req.query.status) filter.status = req.query.status;

    const result = await paginate(Invoice, filter, {
      page: req.query.page,
      limit: req.query.limit,
      sort: "-createdAt",
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

export const getInvoice = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) throw ApiError.notFound("Invoice not found");
    if (req.user.role === "patient" && String(invoice.patientId) !== String(req.user._id)) {
      throw ApiError.forbidden("Not your invoice");
    }
    const items = await InvoiceItem.find({ invoiceId: invoice._id });
    res.json({ success: true, invoice, items });
  } catch (err) {
    next(err);
  }
};
