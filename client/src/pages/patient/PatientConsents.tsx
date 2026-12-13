import { useState } from "react";
import {
  CalendarClock, RefreshCw, Shield, ShieldCheck, ShieldOff, UserPlus,
} from "lucide-react";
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
import { consentsService, caregiversService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate } from "@/lib/format";
import type { Consent, AuthorisedField, CaregiverRecord, ListResponse } from "@/types";

// ── Scope/field labels ────────────────────────────────────────────────────────

const SCOPE_LABELS: Record<string, string> = {
  appointments:  "Appointments",
  records:       "Medical Records",
  prescriptions: "Prescriptions",
  lab_results:   "Lab Results",
  photos:        "Photos",
};

const CAREGIVER_FIELD_OPTIONS: { field: AuthorisedField; label: string; description: string }[] = [
  { field: "vitals",       label: "View Profile & Vitals",   description: "Health profile, blood group, allergies" },
  { field: "medications",  label: "View Prescriptions",       description: "Recent prescriptions and medicines" },
  { field: "schedules",    label: "View & Update Schedule",   description: "Medication schedule and dose tracking" },
  { field: "status_notes", label: "Add Status Updates",       description: "Care notes and observations" },
  { field: "photos",       label: "Upload Care Photos",       description: "Photo upload and AI analysis" },
];

/** Returns today's date as YYYY-MM-DD for use as the min on date inputs. */
function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/** Returns a date N days from today as YYYY-MM-DD. */
function daysFromTodayISO(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

// ── Main page ─────────────────────────────────────────────────────────────────

interface Bundle {
  consents: ListResponse<Consent>;
  caregivers: ListResponse<CaregiverRecord>;
}

export default function PatientConsents() {
  const [revoking, setRevoking] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  // Invite caregiver dialog state
  const [showInvite, setShowInvite] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    caregiverEmail: "",
    relation: "",
    purpose: "Caregiver access",
    expiresAt: daysFromTodayISO(30),
    authorisedFields: [] as AuthorisedField[],
  });

  // Extend dialog state — works for both active and expired caregiver consents.
  // We store the caregiver record _id (not the consent _id) because the
  // PATCH /caregivers/:id/extend endpoint takes the caregiver record id.
  const [extendCgId, setExtendCgId] = useState<string | null>(null);
  const [extending, setExtending] = useState(false);
  const [newExpiresAt, setNewExpiresAt] = useState(daysFromTodayISO(30));

  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [consents, caregivers] = await Promise.all([
      consentsService.list({ limit: 100 }),
      caregiversService.list({ limit: 100 }),
    ]);
    return { consents, caregivers };
  }, []);

  /** Find the caregiver record whose consentId matches a given consent _id. */
  const cgForConsent = (consentId: string): CaregiverRecord | undefined =>
    data?.caregivers.items.find(cg => {
      const id = typeof cg.consentId === "object" ? (cg.consentId as { _id: string })._id : cg.consentId;
      return id === consentId;
    });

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

  const handleInvite = async () => {
    if (!inviteForm.caregiverEmail || !inviteForm.expiresAt) {
      toast.error("Email and expiry date are required");
      return;
    }
    if (inviteForm.authorisedFields.length === 0) {
      toast.error("Select at least one permission");
      return;
    }
    setInviting(true);
    try {
      await caregiversService.invite({
        caregiverEmail:   inviteForm.caregiverEmail,
        relation:         inviteForm.relation || undefined,
        authorisedFields: inviteForm.authorisedFields,
        purpose:          inviteForm.purpose || "Caregiver access",
        expiresAt:        inviteForm.expiresAt,
      });
      toast.success("Caregiver invited successfully");
      setShowInvite(false);
      setInviteForm({
        caregiverEmail: "", relation: "", purpose: "Caregiver access",
        expiresAt: daysFromTodayISO(30), authorisedFields: [],
      });
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to invite caregiver"));
    } finally {
      setInviting(false);
    }
  };

  const handleExtend = async () => {
    if (!extendCgId || !newExpiresAt) {
      toast.error("Please select a new expiry date");
      return;
    }
    setExtending(true);
    try {
      await caregiversService.extend(extendCgId, newExpiresAt);
      toast.success("Access extended successfully");
      setExtendCgId(null);
      setNewExpiresAt(daysFromTodayISO(30));
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to extend access"));
    } finally {
      setExtending(false);
    }
  };

  const openExtend = (consent: Consent) => {
    const cg = cgForConsent(consent._id);
    if (!cg) {
      toast.error("Could not find caregiver record. Try refreshing.");
      return;
    }
    setExtendCgId(cg._id);
    // Default to 30 days from today (or current expiry + 30 days if still active)
    const base = consent.status === "active" ? new Date(consent.expiresAt) : new Date();
    base.setDate(base.getDate() + 30);
    setNewExpiresAt(base.toISOString().slice(0, 10));
  };

  const toggleField = (field: AuthorisedField) => {
    setInviteForm(p => ({
      ...p,
      authorisedFields: p.authorisedFields.includes(field)
        ? p.authorisedFields.filter(f => f !== field)
        : [...p.authorisedFields, field],
    }));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="My Consents" />
        {[1, 2, 3].map(i => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const consents = data?.consents.items ?? [];
  const active   = consents.filter(c => c.status === "active");
  // Expired caregiver consents can be re-activated via extend — show them prominently
  const expiredCg = consents.filter(c => c.status === "expired" && c.grantedToType === "caregiver");
  const inactive  = consents.filter(c => c.status !== "active" && !(c.status === "expired" && c.grantedToType === "caregiver"));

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
              Doctors, hospitals, labs, pharmacies and caregivers can only access your records
              when you have an active consent. Revoking stops their access immediately — you are
              always in control.
            </p>
          </div>
        </div>
      </Card>

      {/* Invite Caregiver section */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Caregivers</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Grant a family member or carer limited access to help manage your care.
            </p>
          </div>
          <Button size="sm" onClick={() => setShowInvite(true)}>
            <UserPlus className="h-4 w-4 mr-1.5" /> Invite Caregiver
          </Button>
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
                {active.map(c => (
                  <ConsentCard
                    key={c._id}
                    consent={c}
                    onRevoke={() => setConfirmId(c._id)}
                    onExtend={c.grantedToType === "caregiver" ? () => openExtend(c) : undefined}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Expired caregiver consents — renewable */}
          {expiredCg.length > 0 && (
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">
                Expired caregiver access — renewable ({expiredCg.length})
              </p>
              <div className="space-y-3">
                {expiredCg.map(c => (
                  <ConsentCard
                    key={c._id}
                    consent={c}
                    onExtend={() => openExtend(c)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Past / revoked */}
          {inactive.length > 0 && (
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">
                Past / revoked ({inactive.length})
              </p>
              <div className="space-y-3">
                {inactive.map(c => <ConsentCard key={c._id} consent={c} />)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Revoke confirmation dialog ── */}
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
              <Button variant="outline" onClick={() => setConfirmId(null)}>
                Cancel
              </Button>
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

      {/* ── Invite caregiver dialog ── */}
      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Caregiver</DialogTitle>
            <DialogDescription>
              Enter your caregiver's email and select what they can access. They must already
              have a Medicure account.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Field label="Caregiver email *">
              <input
                type="email"
                className="input-base"
                placeholder="caregiver@example.com"
                value={inviteForm.caregiverEmail}
                onChange={e => setInviteForm(p => ({ ...p, caregiverEmail: e.target.value }))}
              />
            </Field>
            <Field label="Your relation to them">
              <input
                className="input-base"
                placeholder="e.g. Son, Daughter, Spouse"
                value={inviteForm.relation}
                onChange={e => setInviteForm(p => ({ ...p, relation: e.target.value }))}
              />
            </Field>
            <Field label="Purpose">
              <input
                className="input-base"
                placeholder="e.g. Daily medication assistance"
                value={inviteForm.purpose}
                onChange={e => setInviteForm(p => ({ ...p, purpose: e.target.value }))}
              />
            </Field>
            <Field label="Access expires on *">
              <input
                type="date"
                className="input-base"
                min={todayISO()}
                value={inviteForm.expiresAt}
                onChange={e => setInviteForm(p => ({ ...p, expiresAt: e.target.value }))}
              />
            </Field>
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">
                Permissions *
              </p>
              <div className="space-y-2">
                {CAREGIVER_FIELD_OPTIONS.map(opt => (
                  <label
                    key={opt.field}
                    className="flex items-start gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 rounded border-input"
                      checked={inviteForm.authorisedFields.includes(opt.field)}
                      onChange={() => toggleField(opt.field)}
                    />
                    <div>
                      <p className="text-sm font-medium">{opt.label}</p>
                      <p className="text-xs text-muted-foreground">{opt.description}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInvite(false)}>
              Cancel
            </Button>
            <Button disabled={inviting} onClick={handleInvite}>
              {inviting ? "Inviting…" : "Send Invite"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Extend caregiver access dialog ── */}
      {extendCgId && (
        <Dialog open onOpenChange={() => setExtendCgId(null)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Extend caregiver access</DialogTitle>
              <DialogDescription>
                Choose a new expiry date. The caregiver will be notified and their access will
                resume immediately if it had expired.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2">
              <Field label="New expiry date *">
                <input
                  type="date"
                  className="input-base"
                  min={todayISO()}
                  value={newExpiresAt}
                  onChange={e => setNewExpiresAt(e.target.value)}
                />
              </Field>
              <div className="mt-3 flex gap-2">
                {[7, 30, 90].map(days => (
                  <button
                    key={days}
                    type="button"
                    className="rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted transition-colors"
                    onClick={() => setNewExpiresAt(daysFromTodayISO(days))}
                  >
                    +{days}d
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setExtendCgId(null)}>
                Cancel
              </Button>
              <Button disabled={extending} onClick={handleExtend}>
                <RefreshCw className="h-3.5 w-3.5" />
                {extending ? "Extending…" : "Extend access"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ── Consent card ──────────────────────────────────────────────────────────────

function ConsentCard({
  consent: c,
  onRevoke,
  onExtend,
}: {
  consent: Consent;
  onRevoke?: () => void;
  onExtend?: () => void;
}) {
  const isActive = c.status === "active";
  const daysLeft = isActive
    ? Math.max(0, Math.ceil((new Date(c.expiresAt).getTime() - Date.now()) / 86400000))
    : 0;
  const expiringSoon = isActive && daysLeft <= 7;

  const granteeName =
    c.hospitalId && typeof c.hospitalId === "object"
      ? (c.hospitalId as { name: string }).name
      : c.grantedToId && typeof c.grantedToId === "object"
      ? (c.grantedToId as { name: string }).name
      : null;

  return (
    <Card className={`p-5 ${c.status === "expired" && c.grantedToType === "caregiver" ? "border-amber-200 bg-amber-50/40 dark:border-amber-900/40 dark:bg-amber-950/10" : ""}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {isActive ? (
              <ShieldCheck className="h-4 w-4 text-secondary shrink-0" />
            ) : (
              <ShieldOff className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
            <p className="font-semibold capitalize">
              {granteeName ? (
                <>
                  {granteeName}{" "}
                  <span className="text-muted-foreground font-normal text-sm">
                    ({c.grantedToType})
                  </span>
                </>
              ) : (
                <>{c.grantedToType} access</>
              )}
            </p>
            <ConsentStatusBadge status={c.status} />
            {expiringSoon && (
              <Badge variant="warning" className="text-xs">
                Expires in {daysLeft === 0 ? "today" : `${daysLeft}d`}
              </Badge>
            )}
          </div>

          <p className="text-sm text-muted-foreground">{c.purpose}</p>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {c.scope.map(s => (
              <span
                key={s}
                className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              >
                {SCOPE_LABELS[s] ?? s}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" />
            Granted {formatDate(c.createdAt)} · Expires {formatDate(c.expiresAt)}
          </div>

          {/* Active: days remaining */}
          {isActive && (
            <p className={`text-xs font-medium ${expiringSoon ? "text-amber-600 dark:text-amber-400" : "text-secondary"}`}>
              {daysLeft === 0
                ? "Expires today"
                : `${daysLeft} day${daysLeft !== 1 ? "s" : ""} remaining`}
            </p>
          )}

          {/* Expired caregiver — invite to renew */}
          {c.status === "expired" && c.grantedToType === "caregiver" && (
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
              Access expired on {formatDate(c.expiresAt)}. You can extend to restore access.
            </p>
          )}
        </div>

        {(onRevoke || onExtend) && (
          <div className="flex gap-2 shrink-0">
            {onExtend && (
              <Button variant="outline" size="sm" onClick={onExtend}>
                <RefreshCw className="h-3.5 w-3.5" />
                {c.status === "expired" ? "Renew" : "Extend"}
              </Button>
            )}
            {onRevoke && (
              <Button variant="destructive" size="sm" onClick={onRevoke}>
                <ShieldOff className="h-3.5 w-3.5" /> Revoke
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}
