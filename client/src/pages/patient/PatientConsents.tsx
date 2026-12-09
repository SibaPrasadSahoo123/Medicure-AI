import { useState } from "react";
import { CalendarClock, Shield, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { ConsentStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { consentsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { Consent } from "@/types";

const SCOPE_LABELS: Record<string, string> = {
  appointments: "Appointments",
  records: "Medical Records",
  prescriptions: "Prescriptions",
  lab_results: "Lab Results",
  photos: "Photos",
};

export default function PatientConsents() {
  const [revoking, setRevoking] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi(
    () => consentsService.list({ limit: 100 }),
    []
  );

  const revoke = async (id: string) => {
    setRevoking(id);
    try {
      await consentsService.revoke(id);
      toast.success("Consent revoked. Access stopped immediately.");
      setConfirmId(null);
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to revoke consent"));
    } finally {
      setRevoking(null);
    }
  };

  if (loading) return (
    <div className="space-y-6">
      <PageHeader title="My Consents" />
      {[1,2,3].map(i => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
    </div>
  );

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const consents = data?.items ?? [];
  const active = consents.filter(c => c.status === "active");
  const inactive = consents.filter(c => c.status !== "active");

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Consents"
        description="Control who can access your medical records and for how long."
      />

      {/* Explanation card */}
      <Card className="border-secondary/40 bg-secondary/5 p-4">
        <div className="flex gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-secondary" />
          <div className="text-sm">
            <p className="font-semibold text-secondary">Consent-first access</p>
            <p className="mt-0.5 text-muted-foreground">
              Doctors, hospitals, labs and pharmacies can only access your records when you have
              an active consent. Revoking stops their access immediately — you are always in control.
            </p>
          </div>
        </div>
      </Card>

      {consents.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No consents yet"
          description="When you book an appointment or grant access, your consents will appear here."
        />
      ) : (
        <div className="space-y-6">
          {/* Active consents */}
          {active.length > 0 && (
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">
                Active ({active.length})
              </p>
              <div className="space-y-3">
                {active.map(c => <ConsentCard key={c._id} consent={c} onRevoke={() => setConfirmId(c._id)} />)}
              </div>
            </div>
          )}

          {/* Revoke confirmation dialog */}
          {confirmId && (
            <Dialog open onOpenChange={() => setConfirmId(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Revoke this consent?</DialogTitle>
                  <DialogDescription>
                    Revoking will <strong>immediately stop</strong> access to your records for this
                    grantee. This action cannot be undone, but you can grant access again later.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setConfirmId(null)}>Cancel</Button>
                  <Button
                    variant="destructive"
                    disabled={revoking === confirmId}
                    onClick={() => revoke(confirmId)}
                  >
                    {revoking === confirmId ? "Revoking…" : "Revoke access"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}

          {/* Expired / revoked */}
          {inactive.length > 0 && (
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">
                Past ({inactive.length})
              </p>
              <div className="space-y-3">
                {inactive.map(c => <ConsentCard key={c._id} consent={c} />)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ConsentCard({ consent: c, onRevoke }: { consent: Consent; onRevoke?: () => void }) {
  const isActive = c.status === "active";
  const daysLeft = isActive
    ? Math.max(0, Math.ceil((new Date(c.expiresAt).getTime() - Date.now()) / 86400000))
    : 0;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold capitalize">{c.grantedToType} access</p>
            <ConsentStatusBadge status={c.status} />
            {isActive && daysLeft <= 7 && (
              <Badge variant="warning" className="text-xs">Expires in {daysLeft}d</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">{c.purpose}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {c.scope.map(s => (
              <span key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {SCOPE_LABELS[s] ?? s}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" />
            Granted {formatDate(c.createdAt)} · Expires {formatDate(c.expiresAt)}
          </div>
        </div>
        {isActive && onRevoke && (
          <Button
            variant="destructive"
            size="sm"
            onClick={onRevoke}
            className="shrink-0"
          >
            <ShieldOff className="h-3.5 w-3.5" /> Revoke
          </Button>
        )}
      </div>
    </Card>
  );
}
