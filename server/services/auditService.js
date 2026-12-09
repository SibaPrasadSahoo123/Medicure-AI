import { AuditLog } from "../models/AuditLog.js";

export const auditService = {
  async log({ actorId, actorRole, action, targetType, targetId, hospitalId, meta, ip }) {
    return AuditLog.create({
      actorId,
      actorRole,
      action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      hospitalId,
      meta,
      ip,
      timestamp: new Date(),
    });
  },

  async list({ actorId, action, hospitalId, page = 1, limit = 20 }) {
    const filter = {};
    if (actorId) filter.actorId = actorId;
    if (action) filter.action = action;
    if (hospitalId) filter.hospitalId = hospitalId;

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      AuditLog.find(filter).sort({ timestamp: -1 }).skip(skip).limit(Number(limit)),
      AuditLog.countDocuments(filter),
    ]);

    return {
      items,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    };
  },
};
