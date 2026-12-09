import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorRole: { type: String },
    action: { type: String, required: true }, // e.g. record.access, prescription.approve
    targetType: { type: String },
    targetId: { type: String },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },
    meta: { type: mongoose.Schema.Types.Mixed },
    ip: { type: String },
    timestamp: { type: Date, default: Date.now, index: true },
  }
);

export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
