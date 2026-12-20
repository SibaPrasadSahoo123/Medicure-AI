/**
 * CommissionSettings — Super Admin commission management page.
 *
 * Shows all configured split rules (global + hospital-specific) and lets
 * the super admin create or update them. All amounts are computed on the
 * backend; this page only manages the percentage rates.
 *
 * Rules are validated before saving: platformPct + hospitalPct + doctorPct
 * must equal exactly 100.
 */
import { useState } from "react";
import {
  AlertTriangle, BadgeCheck, Building2, ChevronDown, ChevronUp,
  Edit, Info, Percent, Plus, Save, X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader }  from "@/components/shared/PageHeader";
import { Card }        from "@/components/ui/card";
import { Button }      from "@/components/ui/button";
import { Input }       from "@/components/ui/input";
import { Label }       from "@/components/ui/label";
import { Badge }       from "@/components/ui/badge";
import { Skeleton }    from "@/components/ui/skeleton";
import { FadeIn, Stagger, StaggerItem } from "@/components/shared/motion";
import { ErrorState }  from "@/components/shared/ErrorState";
import { EmptyState }  from "@/components/shared/EmptyState";
import { useApi }      from "@/hooks/useApi";
import { commissionService } from "@/services/resources";
import { apiErrorMessage }   from "@/services/api";
import { formatDate }        from "@/lib/format";
import type { CommissionSettings } from "@/types";

// ── Helpers ───────────────────────────────────────────────────────────────

function pctColor(pct: number, baseline: number): string {
  const diff = pct - baseline;
  if (Math.abs(diff) < 1) return "text-foreground";
  return diff > 0 ? "text-emerald-600" : "text-amber-600";
}

function PctBar({ platform, hospital, doctor }: { platform: number; hospital: number; doctor: number }) {
  return (
    <div className="flex h-3 overflow-hidden rounded-full">
      <div title={`Platform ${platform}%`} style={{ width: `${platform}%` }} className="bg-primary" />
      <div title={`Hospital ${hospital}%`} style={{ width: `${hospital}%` }} className="bg-secondary" />
      <div title={`Doctor ${doctor}%`}     style={{ width: `${doctor}%` }}   className="bg-blue-400" />
    </div>
  );
}

// ── Rule form (create / edit) ─────────────────────────────────────────────

interface RuleFormProps {
  initial?: CommissionSettings;
  onSave: () => void;
  onCancel: () => void;
}

function RuleForm({ initial, onSave, onCancel }: RuleFormProps) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState({
    hospitalId:  initial?.hospitalId ?? "",
    platformPct: String(initial?.platformPct ?? 10),
    hospitalPct: String(initial?.hospitalPct ?? 15),
    doctorPct:   String(initial?.doctorPct   ?? 75),
    notes:       initial?.notes ?? "",
    routeEnabled: initial?.routeEnabled ?? false,
  });
  const [saving, setSaving] = useState(false);

  const platform = Number(form.platformPct) || 0;
  const hospital = Number(form.hospitalPct) || 0;
  const doctor   = Number(form.doctorPct)   || 0;
  const sum      = platform + hospital + doctor;
  const sumOk    = Math.round(sum) === 100;

  const autoDoctor = () => {
    const d = 100 - platform - hospital;
    setForm(f => ({ ...f, doctorPct: String(Math.max(0, d)) }));
  };

  const handleSave = async () => {
    if (!sumOk) {
      toast.error(`Percentages must sum to 100 (currently ${sum.toFixed(1)}).`);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        hospitalId:  form.hospitalId || null,
        platformPct: platform,
        hospitalPct: hospital,
        doctorPct:   doctor,
        notes:       form.notes || undefined,
        routeEnabled: form.routeEnabled,
      };
      if (editing && initial?._id) {
        await commissionService.updateSetting(initial._id, payload);
        toast.success("Commission rule updated.");
      } else {
        await commissionService.createSetting(payload);
        toast.success("Commission rule created.");
      }
      onSave();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not save commission rule."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 border-2 border-primary/20">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-foreground">
        <Percent className="h-4 w-4 text-primary" />
        {editing ? "Edit commission rule" : "New commission rule"}
      </h3>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <Label className="text-xs font-semibold">Hospital (optional — leave blank for global default)</Label>
          <Input
            placeholder="MongoDB ObjectId of the hospital, or blank for global"
            value={form.hospitalId}
            onChange={e => setForm(f => ({ ...f, hospitalId: e.target.value }))}
            disabled={editing}
          />
          <p className="text-[11px] text-muted-foreground">
            A hospital-specific rule overrides the global default for that hospital's payments.
          </p>
        </div>

        {[
          { key: "platformPct" as const, label: "Platform %", hint: "Medicure AI" },
          { key: "hospitalPct" as const, label: "Hospital %", hint: "Hospital owner" },
          { key: "doctorPct"   as const, label: "Doctor %",   hint: "Consulting doctor" },
        ].map(f => (
          <div key={f.key} className="space-y-1.5">
            <Label className="text-xs font-semibold">{f.label} <span className="text-muted-foreground">({f.hint})</span></Label>
            <div className="relative">
              <Input
                type="number" min="0" max="100" step="0.5"
                value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                className="pr-7"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
            </div>
          </div>
        ))}
      </div>

      {/* Live sum indicator */}
      <div className="mt-4 space-y-2">
        <div className={`flex items-center gap-2 text-sm font-medium ${sumOk ? "text-emerald-600" : "text-red-500"}`}>
          {sumOk
            ? <><BadgeCheck className="h-4 w-4" /> Percentages sum to 100% ✓</>
            : <><AlertTriangle className="h-4 w-4" /> Currently {sum.toFixed(1)}% — must equal 100%</>}
          {!sumOk && (
            <button type="button" onClick={autoDoctor}
              className="ml-auto text-xs font-normal underline text-primary">
              Auto-set doctor %
            </button>
          )}
        </div>
        {sumOk && <PctBar platform={platform} hospital={hospital} doctor={doctor} />}
        <div className="flex gap-3 text-[11px]">
          <span><span className="inline-block h-2 w-2 rounded-sm bg-primary mr-1" />Platform</span>
          <span><span className="inline-block h-2 w-2 rounded-sm bg-secondary mr-1" />Hospital</span>
          <span><span className="inline-block h-2 w-2 rounded-sm bg-blue-400 mr-1" />Doctor</span>
        </div>
      </div>

      <div className="mt-4 space-y-1.5">
        <Label className="text-xs font-semibold">Notes (optional)</Label>
        <Input placeholder="e.g. Standard rate from April 2026" value={form.notes}
          onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
      </div>

      <div className="mt-4 flex items-center gap-2">
        <input type="checkbox" id="routeEnabled" checked={form.routeEnabled}
          onChange={e => setForm(f => ({ ...f, routeEnabled: e.target.checked }))} />
        <Label htmlFor="routeEnabled" className="text-xs cursor-pointer">
          Razorpay Route enabled (automatic bank transfers)
        </Label>
      </div>
      {form.routeEnabled && (
        <div className="mt-2 flex gap-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-700">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Route transfers only execute after hospital and doctor linked accounts complete KYC
          verification in the Razorpay Dashboard.
        </div>
      )}

      <div className="mt-5 flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>
          <X className="h-3.5 w-3.5" /> Cancel
        </Button>
        <Button size="sm" onClick={handleSave} disabled={saving || !sumOk}>
          {saving
            ? <><div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Saving…</>
            : <><Save className="h-3.5 w-3.5" /> Save rule</>}
        </Button>
      </div>
    </Card>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────

export default function CommissionSettingsPage() {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing]   = useState<CommissionSettings | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi(
    () => commissionService.listSettings(), []
  );
  const { data: summary } = useApi(
    () => commissionService.getSummary(), []
  );

  const rules = data?.items ?? [];
  const globalRule = rules.find(r => !r.hospitalId);

  const closeForm = () => { setShowForm(false); setEditing(null); refetch(); };

  return (
    <div className="space-y-6">
      <FadeIn>
        <PageHeader
          title="Commission Settings"
          description="Configure how consultation fees are split between the platform, hospitals and doctors."
          actions={
            !showForm && !editing ? (
              <Button size="sm" onClick={() => setShowForm(true)}>
                <Plus className="h-4 w-4" /> New rule
              </Button>
            ) : undefined
          }
        />
      </FadeIn>

      {/* Summary band */}
      {summary && (
        <FadeIn>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "Total collected", value: `₹${summary.summary.totalGrossInr.toLocaleString("en-IN")}`, color: "text-foreground" },
              { label: "Platform earned",  value: `₹${summary.summary.totalPlatformInr.toLocaleString("en-IN")}`, color: "text-primary" },
              { label: "Hospitals earned", value: `₹${summary.summary.totalHospitalInr.toLocaleString("en-IN")}`, color: "text-secondary" },
              { label: "Doctors earned",   value: `₹${summary.summary.totalDoctorInr.toLocaleString("en-IN")}`,   color: "text-blue-600" },
            ].map(s => (
              <Card key={s.label} className="p-4">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className={`text-xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{summary.summary.count} transactions</p>
              </Card>
            ))}
          </div>
        </FadeIn>
      )}

      {/* Route activation notice */}
      <FadeIn>
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div className="text-sm text-blue-800 dark:text-blue-300">
            <p className="font-semibold">Razorpay Route — not yet activated</p>
            <p className="mt-0.5 text-xs opacity-80">
              Automatic bank transfers to hospitals and doctors require Razorpay Route product
              activation and KYC-verified linked accounts. All allocations are currently recorded
              in the ledger for manual settlement. Enable Route in a rule after activation.
            </p>
          </div>
        </div>
      </FadeIn>

      {/* New / edit form */}
      {(showForm || editing) && (
        <FadeIn>
          <RuleForm initial={editing ?? undefined} onSave={closeForm} onCancel={closeForm} />
        </FadeIn>
      )}

      {/* Rules list */}
      {loading ? (
        [1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : rules.length === 0 ? (
        <EmptyState
          icon={Percent}
          title="No commission rules yet"
          description="Click 'New rule' to configure the global default split."
        />
      ) : (
        <Stagger className="space-y-3">
          {rules.map(rule => (
            <StaggerItem key={rule._id}>
              <Card className={`p-5 ${!rule.hospitalId ? "border-primary/30 bg-primary/[0.02]" : ""}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    {rule.hospitalId
                      ? <Building2 className="h-5 w-5 shrink-0 text-secondary" />
                      : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary shrink-0">G</span>}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">
                          {rule.hospitalId ? `Hospital override` : "Global default"}
                        </span>
                        {!rule.hospitalId && <Badge variant="outline" className="text-[10px]">Default</Badge>}
                        {rule.routeEnabled && <Badge variant="success" className="text-[10px]">Route ✓</Badge>}
                      </div>
                      {rule.hospitalId && (
                        <p className="mt-0.5 text-xs text-muted-foreground font-mono">{rule.hospitalId}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <div className="flex gap-3 text-sm tabular-nums">
                      <span className="text-primary font-semibold">{rule.platformPct}%</span>
                      <span className="text-secondary font-semibold">{rule.hospitalPct}%</span>
                      <span className="text-blue-600 font-semibold">{rule.doctorPct}%</span>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" className="h-7 px-2"
                        onClick={() => { setEditing(rule); setShowForm(false); }}>
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2"
                        onClick={() => setExpanded(expanded === rule._id ? null : rule._id)}>
                        {expanded === rule._id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                </div>

                {expanded === rule._id && (
                  <div className="mt-4 space-y-3">
                    <PctBar platform={rule.platformPct} hospital={rule.hospitalPct} doctor={rule.doctorPct} />
                    <div className="grid grid-cols-3 gap-3 text-center text-xs">
                      {[
                        { label: "Platform", pct: rule.platformPct, color: "text-primary bg-primary/8" },
                        { label: "Hospital",  pct: rule.hospitalPct, color: "text-secondary bg-secondary/8" },
                        { label: "Doctor",    pct: rule.doctorPct,   color: "text-blue-600 bg-blue-50" },
                      ].map(col => (
                        <div key={col.label} className={`rounded-xl p-3 ${col.color}`}>
                          <p className="text-2xl font-bold tabular-nums">{col.pct}%</p>
                          <p className="font-semibold mt-0.5">{col.label}</p>
                        </div>
                      ))}
                    </div>
                    {rule.notes && <p className="text-xs text-muted-foreground">Notes: {rule.notes}</p>}
                    <p className="text-[11px] text-muted-foreground">
                      Effective from {formatDate(rule.effectiveFrom ?? rule.createdAt)}
                    </p>
                  </div>
                )}
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
