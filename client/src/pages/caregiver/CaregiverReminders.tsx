/**
 * 8.5 — Reminders + permission expiry display + auto-stop on revoke/expire.
 */
import { useState } from "react";
import {
  BellRing, Plus, CheckCircle, Clock, Repeat, BellOff, Pill,
  CalendarDays, HeartPulse, Circle, Mail,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useApi } from "@/hooks/useApi";
import { useCaregiverGuard } from "@/hooks/useCaregiverGuard";
import { NoAccessState } from "@/components/caregiver/NoAccessState";
import { caregiversService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDateTime } from "@/lib/format";
import type { Reminder, ReminderType } from "@/types";

const TYPE_CONFIG: Record<ReminderType, {
  label: string;
  icon: React.ReactNode;
  color: string;
}> = {
  medication:   { label: "Medication",   icon: <Pill className="h-4 w-4" />,         color: "text-primary" },
  appointment:  { label: "Appointment",  icon: <CalendarDays className="h-4 w-4" />,  color: "text-blue-500" },
  vitals_check: { label: "Vitals Check", icon: <HeartPulse className="h-4 w-4" />,   color: "text-rose-500" },
  other:        { label: "Other",        icon: <Circle className="h-4 w-4" />,        color: "text-muted-foreground" },
};

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }
> = {
  active:       { label: "Active",       variant: "success" },
  done:         { label: "Done",         variant: "secondary" },
  dismissed:    { label: "Dismissed",    variant: "secondary" },
  auto_stopped: { label: "Auto-stopped", variant: "danger" },
};

export default function CaregiverReminders() {
  const guard = useCaregiverGuard();
  const [filter, setFilter] = useState<"active" | "all">("active");

  const { data, loading, error, refetch } = useApi(
    () =>
      caregiversService.listReminders(
        filter === "active" ? { status: "active", limit: 100 } : { limit: 100 }
      ),
    [filter]
  );

  const [acting, setActing] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "medication" as ReminderType,
    scheduledAt: "",
    repeatPattern: "none" as "none" | "daily" | "weekly",
    notifyEmail: false,
  });

  const handleDismiss = async (id: string, status: "done" | "dismissed") => {
    setActing(id);
    try {
      await caregiversService.updateReminder(id, { status });
      toast.success(status === "done" ? "Marked as done" : "Reminder dismissed");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to update reminder"));
    } finally {
      setActing(null);
    }
  };

  const handleAdd = async () => {
    if (!form.title.trim() || !form.scheduledAt) {
      toast.error("Title and scheduled time are required");
      return;
    }
    setAdding(true);
    try {
      await caregiversService.createReminder({
        title: form.title,
        description: form.description || undefined,
        type: form.type,
        scheduledAt: form.scheduledAt,
        repeatPattern: form.repeatPattern,
        notifyEmail: form.notifyEmail,
      });
      toast.success("Reminder created");
      setShowAdd(false);
      setForm({
        title: "", description: "", type: "medication",
        scheduledAt: "", repeatPattern: "none", notifyEmail: false,
      });
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to create reminder"));
    } finally {
      setAdding(false);
    }
  };

  const reminders = data?.items ?? [];
  const autoStopped = reminders.filter(r => r.status === "auto_stopped");

  // Guard early returns — after all hooks and derived vars
  if (guard.loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reminders" />
        <SectionLoader lines={4} />
      </div>
    );
  }
  if (guard.noAccess || guard.expired || guard.revoked) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reminders" />
        <NoAccessState state={guard.state} onRefetch={guard.refetch} />
      </div>
    );
  }
  if (guard.accessError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reminders" />
        <ErrorState message={guard.accessError} onRetry={guard.refetch} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reminders"
        description="Set medication and care reminders. They stop automatically if your access is revoked."
      />

      {/* Auto-stopped notice */}
      {autoStopped.length > 0 && (
        <Card className="border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/5 p-4">
          <div className="flex gap-2 text-sm">
            <BellOff className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold text-red-700 dark:text-red-400">
                {autoStopped.length} reminder
                {autoStopped.length > 1 ? "s" : ""} auto-stopped
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                These were stopped because the linked patient consent was revoked or expired.
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {(["active", "all"] as const).map(f => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "default" : "outline"}
              onClick={() => setFilter(f)}
              className="capitalize"
            >
              {f}
            </Button>
          ))}
        </div>
        <Button size="sm" onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4 mr-1" /> Add Reminder
        </Button>
      </div>

      {loading && <SectionLoader lines={3} />}
      {error && <ErrorState message={error} onRetry={refetch} />}

      {!loading && !error && reminders.length === 0 && (
        <EmptyState
          icon={BellRing}
          title="No reminders"
          description={
            filter === "active"
              ? "No active reminders. Add one to get started."
              : "No reminders found."
          }
        />
      )}

      <div className="space-y-3">
        {reminders.map((r: Reminder) => {
          const tc = TYPE_CONFIG[r.type];
          const sb = STATUS_BADGE[r.status];
          const isActive = r.status === "active";
          return (
            <Card
              key={r._id}
              className={`p-4 ${r.status === "auto_stopped" ? "opacity-70" : ""}`}
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`mt-0.5 shrink-0 ${tc.color}`}>{tc.icon}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium truncate">{r.title}</p>
                      {r.notifyEmail && (
                        <span
                          className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"
                          title="Email notification enabled"
                        >
                          <Mail className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    {r.description && (
                      <p className="text-sm text-muted-foreground mt-0.5">{r.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateTime(r.scheduledAt)}
                      </span>
                      {r.repeatPattern !== "none" && (
                        <span className="flex items-center gap-1">
                          <Repeat className="h-3.5 w-3.5" />
                          {r.repeatPattern}
                        </span>
                      )}
                      {r.autoStoppedReason && (
                        <span className="text-red-500">{r.autoStoppedReason}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={sb.variant}>{sb.label}</Badge>
                  {isActive && (
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={acting === r._id}
                        onClick={() => handleDismiss(r._id, "done")}
                        title="Mark as done"
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={acting === r._id}
                        onClick={() => handleDismiss(r._id, "dismissed")}
                        title="Dismiss"
                      >
                        <BellOff className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* ── Add reminder dialog ── */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Reminder</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Field label="Title *">
              <input
                className="input-base"
                placeholder="e.g. Evening medication"
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
              />
            </Field>
            <Field label="Type">
              <select
                className="input-base"
                value={form.type}
                onChange={e => setForm(p => ({ ...p, type: e.target.value as ReminderType }))}
              >
                {Object.entries(TYPE_CONFIG).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </Field>
            <Field label="Scheduled at *">
              <input
                type="datetime-local"
                className="input-base"
                value={form.scheduledAt}
                onChange={e => setForm(p => ({ ...p, scheduledAt: e.target.value }))}
              />
            </Field>
            <Field label="Repeat">
              <select
                className="input-base"
                value={form.repeatPattern}
                onChange={e =>
                  setForm(p => ({
                    ...p,
                    repeatPattern: e.target.value as typeof form.repeatPattern,
                  }))
                }
              >
                <option value="none">No repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </Field>
            <Field label="Description">
              <input
                className="input-base"
                placeholder="Optional note"
                value={form.description}
                onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              />
            </Field>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="rounded border-input"
                checked={form.notifyEmail}
                onChange={e => setForm(p => ({ ...p, notifyEmail: e.target.checked }))}
              />
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" /> Email notification
              </span>
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
            <Button disabled={adding} onClick={handleAdd}>
              {adding ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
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
