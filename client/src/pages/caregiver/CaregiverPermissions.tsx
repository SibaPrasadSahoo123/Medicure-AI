/**
 * 8.5 — Permissions list + expiry display.
 * Server auto-expires overdue consents on every list call.
 * Caregivers cannot revoke their own access — only patients can.
 */
import {
  CalendarClock, Clock, ShieldCheck, ShieldOff, AlertTriangle, XCircle,
} from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ConsentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { caregiversService } from "@/services/resources";
import { formatDate } from "@/lib/format";
import type { Consent } from "@/types";

const SCOPE_LABELS: Record<string, string> = {
  medications:  "Prescriptions",
  schedules:    "Medicine Schedule",
  status_notes: "Status Notes",
  photos:       "Care Photos",
  vitals:       "Health Profile",
  appointments: "Appointments",
  records:      "Medical Records",
  prescriptions:"Prescriptions",
  lab_results:  "Lab Results",
};

export default function CaregiverPermissions() {
  // This call also triggers server-side auto-expiry of overdue consents.
  const { data, loading, error, refetch } = useApi(
    () => caregiversService.listPermissions({ limit: 100 }),
    []
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Permissions" />
        <SectionLoader lines={4} />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const consents = data?.items ?? [];
  const active   = consents.filter(c => c.status === "active");
  const inactive = consents.filter(c => c.status !== "active");

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Permissions"
        description="Permissions granted to you by patients. Access stops automatically on revocation or expiry."
      />

      {/* Info panel */}
      <Card className="border-secondary/40 bg-secondary/5 p-4">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
          <div className="text-sm">
            <p className="font-semibold text-secondary">Consent-first access</p>
            <p className="mt-0.5 text-muted-foreground">
              You can only view patient data while an active consent exists. When a consent is
              revoked or expires, access stops immediately and all linked reminders are
              auto-stopped. The patient can renew access at any time from their Consents page.
            </p>
          </div>
        </div>
      </Card>

      {consents.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No permissions yet"
          description="A patient must grant you access from their Consents page before you can view their data."
        />
      ) : (
        <div className="space-y-6">
          {/* Active */}
          {active.length > 0 && (
            <section>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">
                Active access ({active.length})
              </p>
              <div className="space-y-3">
                {active.map(c => <PermissionCard key={c._id} consent={c} />)}
              </div>
            </section>
          )}

          {/* Past / revoked / expired */}
          {inactive.length > 0 && (
            <section>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">
                Past / revoked ({inactive.length})
              </p>
              <div className="space-y-3">
                {inactive.map(c => <PermissionCard key={c._id} consent={c} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function PermissionCard({ consent: c }: { consent: Consent }) {
  const isActive   = c.status === "active";
  const isRevoked  = c.status === "revoked";
  const isExpired  = c.status === "expired";

  const expiryMs  = new Date(c.expiresAt).getTime();
  const totalMs   = c.createdAt
    ? expiryMs - new Date(c.createdAt).getTime()
    : null;
  const remainMs  = isActive ? Math.max(0, expiryMs - Date.now()) : 0;
  const daysLeft  = isActive ? Math.ceil(remainMs / 86400000) : 0;
  const hoursLeft = isActive && daysLeft === 0 ? Math.ceil(remainMs / 3600000) : null;

  // Progress: 0–100 representing time elapsed. Only shown for active consents.
  const progressPct =
    isActive && totalMs && totalMs > 0
      ? Math.min(100, Math.round(((Date.now() - new Date(c.createdAt!).getTime()) / totalMs) * 100))
      : null;

  const expiringSoon  = isActive && daysLeft <= 7;
  const expiringToday = isActive && daysLeft === 0;

  return (
    <Card className={`p-5 transition-colors ${isRevoked ? "border-red-200 dark:border-red-900/40" : isExpired ? "border-muted" : expiringSoon ? "border-amber-200 dark:border-amber-900/40" : ""}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2 min-w-0 flex-1">

          {/* Header row */}
          <div className="flex flex-wrap items-center gap-2">
            {isActive ? (
              <ShieldCheck className="h-4 w-4 text-secondary shrink-0" />
            ) : (
              <ShieldOff className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
            <p className="font-semibold">{c.purpose}</p>
            <ConsentStatusBadge status={c.status} />
            {expiringSoon && (
              <Badge
                variant="warning"
                className="flex items-center gap-1 text-xs"
              >
                <AlertTriangle className="h-3 w-3" />
                {expiringToday
                  ? (hoursLeft !== null && hoursLeft > 0 ? `Expires in ${hoursLeft}h` : "Expires soon")
                  : `Expires in ${daysLeft}d`}
              </Badge>
            )}
          </div>

          {/* Scope chips */}
          {c.scope.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {c.scope.map(s => (
                <span
                  key={s}
                  className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                >
                  {SCOPE_LABELS[s] ?? s}
                </span>
              ))}
            </div>
          )}

          {/* Dates row */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5 shrink-0" />
            <span>
              Granted {formatDate(c.createdAt)} · Expires {formatDate(c.expiresAt)}
            </span>
          </div>

          {/* Active: progress bar + days remaining */}
          {isActive && (
            <div className="space-y-1 pt-0.5">
              {progressPct !== null && (
                <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      progressPct >= 90
                        ? "bg-red-500"
                        : progressPct >= 75
                        ? "bg-amber-500"
                        : "bg-secondary"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
              <p className={`text-xs font-medium ${expiringSoon ? "text-amber-600 dark:text-amber-400" : "text-secondary"}`}>
                <Clock className="inline h-3 w-3 mr-0.5 -mt-0.5" />
                {expiringToday
                  ? (hoursLeft !== null && hoursLeft > 0
                      ? `Expires in ${hoursLeft} hour${hoursLeft !== 1 ? "s" : ""}`
                      : "Expiring very soon")
                  : `${daysLeft} day${daysLeft !== 1 ? "s" : ""} remaining`}
              </p>
            </div>
          )}

          {/* Revoked note */}
          {isRevoked && (
            <div className="flex items-start gap-1.5 mt-1">
              <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0 mt-0.5" />
              <p className="text-xs text-red-500">
                Access was revoked by the patient — all linked reminders have been auto-stopped.
              </p>
            </div>
          )}

          {/* Expired note */}
          {isExpired && (
            <p className="text-xs text-muted-foreground mt-1">
              Access expired on {formatDate(c.expiresAt)} — all linked reminders have been
              auto-stopped. Ask the patient to extend if you still need access.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
