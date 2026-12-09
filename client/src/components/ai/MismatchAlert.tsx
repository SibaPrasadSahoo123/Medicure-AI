import { AlertTriangle, Info, XCircle } from "lucide-react";
import type { AiMismatch } from "@/types/ai";

const severityConfig = {
  info: {
    icon: Info,
    bg: "bg-blue-50 border-blue-200 text-blue-800",
    iconColor: "text-blue-500",
    label: "Note",
  },
  warning: {
    icon: AlertTriangle,
    bg: "bg-amber-50 border-amber-200 text-amber-800",
    iconColor: "text-amber-500",
    label: "Warning",
  },
  critical: {
    icon: XCircle,
    bg: "bg-red-50 border-red-200 text-red-800",
    iconColor: "text-red-500",
    label: "Critical",
  },
};

export function MismatchAlert({ mismatch }: { mismatch: AiMismatch }) {
  const cfg = severityConfig[mismatch.severity] ?? severityConfig.warning;
  const Icon = cfg.icon;
  return (
    <div className={`flex gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${cfg.bg}`}>
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
      <div>
        <span className="font-semibold capitalize">{cfg.label}: </span>
        <span className="font-medium capitalize">{mismatch.field.replace(/_/g, " ")}</span>
        {" — "}
        {mismatch.message}
      </div>
    </div>
  );
}

export function MismatchList({ mismatches }: { mismatches: AiMismatch[] }) {
  if (!mismatches?.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        ⚠️ AI-flagged mismatches for doctor review
      </p>
      {mismatches.map((m, i) => (
        <MismatchAlert key={i} mismatch={m} />
      ))}
    </div>
  );
}
