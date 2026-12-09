import { auditService } from "../services/auditService.js";

export const listAuditLogs = async (req, res, next) => {
  try {
    const result = await auditService.list({
      actorId: req.query.actorId,
      action: req.query.action,
      hospitalId: req.query.hospitalId,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};
