import { AuditLog } from "../models/AuditLog.js";

/**
 * Attach auditLog helper to res.locals for controllers to call explicitly.
 * Usage: await res.locals.audit("record.access", { targetType, targetId });
 */
export function auditMiddleware(req, res, next) {
  res.locals.audit = (action, meta = {}) => {
    if (!req.user) return Promise.resolve();
    return AuditLog.create({
      actorId: req.user._id,
      actorRole: req.user.role,
      action,
      hospitalId: req.user.hospitalId,
      ip: req.ip,
      meta,
      timestamp: new Date(),
      ...meta,
    });
  };
  next();
}
