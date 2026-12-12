/**
 * 8.3 — Medication schedule view + care status update.
 */
import { useState } from "react";
import {
  Pill, Plus, CheckCircle, XCircle, MinusCircle, ClipboardList,
  Clock, HelpCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useApi } from "@/hooks/useApi";
import { useCaregiverGuard } from "@/hooks/useCaregiverGuard";
import { NoAccessState } from "@/components/caregiver/NoAccessState";
import { caregiversService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { formatDate, formatDateTime } from "@/lib/format";
import type { MedicationSchedule, CareNote, ScheduleSlot } from "@/types";

// ── Helpers ──────────────────────────────────────────────────────────────────

type SlotStatus = ScheduleSlot["status"];

const SLOT_CONFIG: Record<SlotStatus, {
  label: string;
  color: string;
  bg: string;
  icon: React.ReactNode;
}> = {
  pending: {
    label: "Pending",
    color: "text-muted-foreground",
    bg: "bg-muted/30",
    icon: <Clock className="h-4 w-4" />,
  },
  given: {
    label: "Given",
    color: "text-green-600",
    bg: "bg-green-50 dark:bg-green-900/10",
    icon: <CheckCircle className="h-4 w-4" />,
  },
  missed: {
    label: "Missed",
    color: "text-red-500",
    bg: "bg-red-50 dark:bg-red-900/10",
    icon: <XCircle className="h-4 w-4" />,
  },
  skipped: {
    label: "Skipped",
    color: "text-muted-foreground",
    bg: "bg-muted/30",
    icon: <MinusCircle className="h-4 w-4" />,
  },
  unable_to_confirm: {
    label: "Unable to confirm",
    color: "text-amber-600",
    bg: "bg-amber-50 dark:bg-amber-900/10",
    icon: <HelpCircle className="h-4 w-4" />,
  },
};

const CATEGORY_LABEL: Record<string, string> = {
  general:    "General",
  medication: "Medication",
  vitals:     "Vitals",
  behaviour:  "Behaviour",
  nutrition:  "Nutrition",
  other:      "Other",
};

// ── Main component ────────────────────────────────────────────────────────────

export default function MedicationSchedulePage() {
  const guard = useCaregiverGuard();
  const [activeTab, setActiveTab] = useState<"schedule" | "notes">("schedule");

  // Schedule data
  const {
    data: schedData,
    loading: schedLoading,
    error: schedErr,
    refetch: refetchSched,
  } = useApi(() => caregiversService.listSchedules({ limit: 50 }), []);

  // Care notes data
  const {
    data: noteData,
    loading: noteLoading,
    error: noteErr,
    refetch: refetchNotes,
  } = useApi(() => caregiversService.listCareNotes({ limit: 50 }), []);

  // Add schedule dialog
  const [showAddSched, setShowAddSched] = useState(false);
  const [addingSchedule, setAddingSchedule] = useState(false);
  const [newSched, setNewSched] = useState({
    medicineName: "",
    dosage: "",
    frequency: "",
    instructions: "",
    startDate: "",
    endDate: "",
    times: "08:00",
  });

  // Add note dialog
  const [showAddNote, setShowAddNote] = useState(false);
  const [addingNote, setAddingNote] = useState(false);
  const [newNote, setNewNote] = useState({
    note: "",
    category: "general",
    bp: "",
    temp: "",
    pulse: "",
    o2: "",
  });

  // Slot update loading key: "scheduleId-slotIndex"
  const [slotLoading, setSlotLoading] = useState<string | null>(null);

  // Guard early returns — must be after all hooks
  if (guard.loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Medication Schedule & Updates" />
        <SectionLoader lines={4} />
      </div>
    );
  }
  if (guard.noAccess || guard.expired || guard.revoked) {
    return (
      <div className="space-y-6">
        <PageHeader title="Medication Schedule & Updates" />
        <NoAccessState state={guard.state} onRefetch={guard.refetch} />
      </div>
    );
  }
  if (guard.accessError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Medication Schedule & Updates" />
        <ErrorState message={guard.accessError} onRetry={guard.refetch} />
      </div>
    );
  }

  const handleAddSchedule = async () => {
    if (!newSched.medicineName || !newSched.startDate) {
      toast.error("Medicine name and start date are required");
      return;
    }
    setAddingSchedule(true);
    try {
      const times = newSched.times
        .split(",")
        .map(t => ({ time: t.trim() }))
        .filter(t => t.time);
      await caregiversService.createSchedule({
        medicineName: newSched.medicineName,
        dosage: newSched.dosage || undefined,
        frequency: newSched.frequency || undefined,
        instructions: newSched.instructions || undefined,
        startDate: newSched.startDate,
        endDate: newSched.endDate || undefined,
        todaySlots: times,
      });
      toast.success("Medication schedule created");
      setShowAddSched(false);
      setNewSched({
        medicineName: "", dosage: "", frequency: "", instructions: "",
        startDate: "", endDate: "", times: "08:00",
      });
      refetchSched();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to create schedule"));
    } finally {
      setAddingSchedule(false);
    }
  };

  const handleUpdateSlot = async (
    scheduleId: string,
    slotIndex: number,
    status: SlotStatus
  ) => {
    if (status === "pending") return;
    const key = `${scheduleId}-${slotIndex}`;
    setSlotLoading(key);
    try {
      await caregiversService.updateSlot(scheduleId, { slotIndex, status });
      toast.success(`Marked as ${SLOT_CONFIG[status].label}`);
      refetchSched();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to update slot"));
    } finally {
      setSlotLoading(null);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.note.trim()) {
      toast.error("Note text is required");
      return;
    }
    setAddingNote(true);
    try {
      await caregiversService.createCareNote({
        note: newNote.note,
        category: newNote.category,
        vitals: {
          bloodPressure: newNote.bp || undefined,
          temperature: newNote.temp || undefined,
          pulse: newNote.pulse || undefined,
          oxygenSaturation: newNote.o2 || undefined,
        },
      });
      toast.success("Status update saved");
      setShowAddNote(false);
      setNewNote({ note: "", category: "general", bp: "", temp: "", pulse: "", o2: "" });
      refetchNotes();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to save note"));
    } finally {
      setAddingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medication Schedule & Updates"
        description="Track medicines and log daily care observations."
      />

      <Tabs value={activeTab} onValueChange={v => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="schedule">
            <Pill className="h-4 w-4 mr-1.5" />Schedule
          </TabsTrigger>
          <TabsTrigger value="notes">
            <ClipboardList className="h-4 w-4 mr-1.5" />Status Updates
          </TabsTrigger>
        </TabsList>

        {/* ── Medication schedule tab ── */}
        <TabsContent value="schedule" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowAddSched(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add Medication
            </Button>
          </div>

          {schedLoading && <SectionLoader lines={3} />}
          {schedErr && <ErrorState message={schedErr} onRetry={refetchSched} />}

          {!schedLoading && !schedErr && (schedData?.items ?? []).length === 0 && (
            <EmptyState
              icon={Pill}
              title="No schedules"
              description="Add a medication to start tracking doses."
            />
          )}

          {(schedData?.items ?? []).map((s: MedicationSchedule) => (
            <Card key={s._id} className="p-4">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <p className="font-semibold">{s.medicineName}</p>
                  <p className="text-sm text-muted-foreground">
                    {[s.dosage, s.frequency].filter(Boolean).join(" · ")}
                  </p>
                  {s.instructions && (
                    <p className="text-xs text-muted-foreground mt-0.5">{s.instructions}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    From {formatDate(s.startDate)}
                    {s.endDate ? ` to ${formatDate(s.endDate)}` : ""}
                  </p>
                </div>
                <Badge variant={s.isActive ? "success" : "secondary"}>
                  {s.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              {/* Today's slots */}
              {s.todaySlots.length > 0 && (
                <div className="mt-3 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    Today's doses
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {s.todaySlots.map((slot, i) => {
                      const cfg = SLOT_CONFIG[slot.status];
                      const key = `${s._id}-${i}`;
                      const busy = slotLoading === key;
                      return (
                        <div
                          key={i}
                          className={`rounded-lg border border-border px-2.5 py-2 ${cfg.bg}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className={cfg.color}>{cfg.icon}</span>
                            <span className="text-sm font-medium">{slot.time}</span>
                          </div>

                          {slot.status === "pending" ? (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {(
                                [
                                  { status: "given",             label: "Given",   cls: "bg-green-100 text-green-700 hover:bg-green-200" },
                                  { status: "missed",            label: "Missed",  cls: "bg-red-100 text-red-700 hover:bg-red-200" },
                                  { status: "skipped",           label: "Skipped", cls: "bg-slate-100 text-slate-600 hover:bg-slate-200" },
                                  { status: "unable_to_confirm", label: "Unable",  cls: "bg-amber-100 text-amber-700 hover:bg-amber-200" },
                                ] as { status: SlotStatus; label: string; cls: string }[]
                              ).map(btn => (
                                <button
                                  key={btn.status}
                                  className={`rounded px-1.5 py-0.5 text-xs font-medium transition-colors disabled:opacity-50 ${btn.cls}`}
                                  disabled={busy}
                                  onClick={() => handleUpdateSlot(s._id, i, btn.status)}
                                >
                                  {btn.label}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1">
                              <span className={`text-xs font-medium ${cfg.color}`}>
                                {cfg.label}
                              </span>
                              {slot.updatedAt && (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {formatDateTime(slot.updatedAt)}
                                  {slot.updatedBy ? ` · ${slot.updatedBy}` : ""}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </TabsContent>

        {/* ── Care notes tab ── */}
        <TabsContent value="notes" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowAddNote(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add Update
            </Button>
          </div>

          {noteLoading && <SectionLoader lines={3} />}
          {noteErr && <ErrorState message={noteErr} onRetry={refetchNotes} />}

          {!noteLoading && !noteErr && (noteData?.items ?? []).length === 0 && (
            <EmptyState
              icon={ClipboardList}
              title="No updates yet"
              description="Start logging daily care observations."
            />
          )}

          {(noteData?.items ?? []).map((n: CareNote) => (
            <Card key={n._id} className="p-4">
              <div className="flex items-center justify-between mb-2">
                <Badge variant="outline" className="text-xs">
                  {CATEGORY_LABEL[n.category] ?? n.category}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {formatDateTime(n.createdAt)}
                </span>
              </div>
              <p className="text-sm">{n.note}</p>
              {n.vitals && Object.values(n.vitals).some(Boolean) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {n.vitals.bloodPressure && (
                    <VitalChip label="BP" value={n.vitals.bloodPressure} />
                  )}
                  {n.vitals.temperature && (
                    <VitalChip label="Temp" value={n.vitals.temperature} />
                  )}
                  {n.vitals.pulse && (
                    <VitalChip label="Pulse" value={n.vitals.pulse} />
                  )}
                  {n.vitals.oxygenSaturation && (
                    <VitalChip label="SpO₂" value={n.vitals.oxygenSaturation} />
                  )}
                </div>
              )}
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      {/* ── Add schedule dialog ── */}
      <Dialog open={showAddSched} onOpenChange={setShowAddSched}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Medication Schedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Field label="Medicine name *">
              <input
                className="input-base"
                value={newSched.medicineName}
                placeholder="e.g. Metformin"
                onChange={e => setNewSched(p => ({ ...p, medicineName: e.target.value }))}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Dosage">
                <input
                  className="input-base"
                  placeholder="e.g. 500 mg"
                  value={newSched.dosage}
                  onChange={e => setNewSched(p => ({ ...p, dosage: e.target.value }))}
                />
              </Field>
              <Field label="Frequency">
                <input
                  className="input-base"
                  placeholder="e.g. twice daily"
                  value={newSched.frequency}
                  onChange={e => setNewSched(p => ({ ...p, frequency: e.target.value }))}
                />
              </Field>
            </div>
            <Field label="Instructions">
              <input
                className="input-base"
                placeholder="e.g. take with food"
                value={newSched.instructions}
                onChange={e => setNewSched(p => ({ ...p, instructions: e.target.value }))}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Start date *">
                <input
                  type="date"
                  className="input-base"
                  value={newSched.startDate}
                  onChange={e => setNewSched(p => ({ ...p, startDate: e.target.value }))}
                />
              </Field>
              <Field label="End date">
                <input
                  type="date"
                  className="input-base"
                  value={newSched.endDate}
                  onChange={e => setNewSched(p => ({ ...p, endDate: e.target.value }))}
                />
              </Field>
            </div>
            <Field label="Dose times (HH:mm, comma-separated)">
              <input
                className="input-base"
                placeholder="08:00, 20:00"
                value={newSched.times}
                onChange={e => setNewSched(p => ({ ...p, times: e.target.value }))}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddSched(false)}>
              Cancel
            </Button>
            <Button disabled={addingSchedule} onClick={handleAddSchedule}>
              {addingSchedule ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add care note dialog ── */}
      <Dialog open={showAddNote} onOpenChange={setShowAddNote}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Care Update</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Field label="Category">
              <select
                className="input-base"
                value={newNote.category}
                onChange={e => setNewNote(p => ({ ...p, category: e.target.value }))}
              >
                {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="Note *">
              <textarea
                className="input-base resize-none"
                rows={3}
                placeholder="Describe the patient's status…"
                value={newNote.note}
                onChange={e => setNewNote(p => ({ ...p, note: e.target.value }))}
              />
            </Field>
            <p className="text-xs font-medium text-muted-foreground">Vitals (optional)</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Blood Pressure">
                <input
                  className="input-base"
                  placeholder="120/80"
                  value={newNote.bp}
                  onChange={e => setNewNote(p => ({ ...p, bp: e.target.value }))}
                />
              </Field>
              <Field label="Temperature">
                <input
                  className="input-base"
                  placeholder="98.6°F"
                  value={newNote.temp}
                  onChange={e => setNewNote(p => ({ ...p, temp: e.target.value }))}
                />
              </Field>
              <Field label="Pulse">
                <input
                  className="input-base"
                  placeholder="72 bpm"
                  value={newNote.pulse}
                  onChange={e => setNewNote(p => ({ ...p, pulse: e.target.value }))}
                />
              </Field>
              <Field label="SpO₂">
                <input
                  className="input-base"
                  placeholder="98%"
                  value={newNote.o2}
                  onChange={e => setNewNote(p => ({ ...p, o2: e.target.value }))}
                />
              </Field>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddNote(false)}>
              Cancel
            </Button>
            <Button disabled={addingNote} onClick={handleAddNote}>
              {addingNote ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VitalChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
      {label}: {value}
    </span>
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
