import { useState } from "react";
import {
  CalendarDays, ChevronDown, ChevronUp, Plus, Trash2,
  Save, AlertCircle, Stethoscope, Clock,
} from "lucide-react";
import { toast }                    from "sonner";
import { PageHeader }               from "@/components/shared/PageHeader";
import { SectionLoader }            from "@/components/shared/SectionLoader";
import { ErrorState }               from "@/components/shared/ErrorState";
import { EmptyState }               from "@/components/shared/EmptyState";
import { Button }                   from "@/components/ui/button";
import { Input }                    from "@/components/ui/input";
import { Label }                    from "@/components/ui/label";
import { Badge }                    from "@/components/ui/badge";
import { Card }                     from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useApi }          from "@/hooks/useApi";
import { staffService }    from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import type { HospitalScheduleEntry } from "@/types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface SlotDraft {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotDurationMin: number;
  isAvailable: boolean;
}

const NEW_SLOT = (): SlotDraft => ({
  dayOfWeek: 1,
  startTime: "09:00",
  endTime: "13:00",
  slotDurationMin: 30,
  isAvailable: true,
});

function computeSlots(start: string, end: string, duration: number): number {
  const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const diff = toMin(end) - toMin(start);
  return diff > 0 ? Math.floor(diff / duration) : 0;
}

function nameOf(ref: { name?: string; email?: string } | string | undefined) {
  if (!ref) return "—";
  if (typeof ref === "string") return ref;
  return ref.name ?? ref.email ?? "—";
}

export default function Schedules() {
  const [deptFilter, setDeptFilter] = useState("all");
  const [expanded, setExpanded]     = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<HospitalScheduleEntry | null>(null);
  const [drafts, setDrafts]         = useState<SlotDraft[]>([]);
  const [saving, setSaving]         = useState(false);
  const [addSlotDialog, setAddSlot] = useState<{ doctorId: string; doctorName: string } | null>(null);
  const [newSlot, setNewSlot]       = useState<SlotDraft>(NEW_SLOT());
  const [addingSlot, setAddingSlot] = useState(false);

  const { data: deptData } = useApi(() => staffService.listDepartments(), []);
  const departments = deptData?.items ?? [];

  const params: Record<string, unknown> = {};
  if (deptFilter !== "all") params.departmentId = deptFilter;

  const { data, loading, error, refetch } = useApi(
    () => staffService.listSchedules(params), [deptFilter]
  );

  const entries: HospitalScheduleEntry[] = data?.items ?? [];

  // ── Open edit modal — load doctor's current schedules as drafts ────
  const openEdit = (entry: HospitalScheduleEntry) => {
    setEditingDoc(entry);
    setDrafts(
      entry.schedules.map(s => ({
        dayOfWeek:       s.dayOfWeek,
        startTime:       s.startTime,
        endTime:         s.endTime,
        slotDurationMin: s.slotDurationMin,
        isAvailable:     s.isAvailable,
      }))
    );
  };

  const addDraft = () => {
    const usedDays = new Set(drafts.map(d => d.dayOfWeek));
    const nextDay = [1,2,3,4,5,6,0].find(d => !usedDays.has(d)) ?? 0;
    setDrafts(prev => [...prev, { ...NEW_SLOT(), dayOfWeek: nextDay }]);
  };

  const removeDraft = (idx: number) =>
    setDrafts(prev => prev.filter((_, i) => i !== idx));

  const updateDraft = <K extends keyof SlotDraft>(idx: number, k: K, v: SlotDraft[K]) =>
    setDrafts(prev => prev.map((d, i) => i === idx ? { ...d, [k]: v } : d));

  const saveSchedules = async () => {
    if (!editingDoc) return;
    // Validate no duplicate days
    const days = drafts.map(d => d.dayOfWeek);
    if (new Set(days).size !== days.length) {
      toast.error("Each day can only appear once"); return;
    }
    for (const d of drafts) {
      if (d.startTime >= d.endTime) {
        toast.error(`Start time must be before end time (${DAYS[d.dayOfWeek]})`); return;
      }
    }
    setSaving(true);
    try {
      await staffService.setSchedules(String(editingDoc.doctor._id), drafts);
      toast.success("Schedule saved");
      setEditingDoc(null);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Save failed")); }
    finally { setSaving(false); }
  };

  // ── Quick-add single slot ────────────────────────────────────────────
  const submitAddSlot = async () => {
    if (!addSlotDialog) return;
    if (newSlot.startTime >= newSlot.endTime) {
      toast.error("Start time must be before end time"); return;
    }
    setAddingSlot(true);
    try {
      await staffService.addSchedule(addSlotDialog.doctorId, newSlot);
      toast.success(`Slot added for ${DAYS[newSlot.dayOfWeek]}`);
      setAddSlot(null);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Add failed")); }
    finally { setAddingSlot(false); }
  };

  const deleteSlot = async (scheduleId: string, docName: string) => {
    if (!confirm(`Remove this schedule slot for ${docName}?`)) return;
    try {
      await staffService.deleteSchedule(scheduleId);
      toast.success("Slot removed");
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Remove failed")); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Schedules"
        description="Manage weekly availability and consultation slots for each doctor."
        actions={<CalendarDays className="h-4 w-4 text-primary" />}
      />

      {/* Department filter */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="h-9 w-[180px] text-xs">
            <SelectValue placeholder="All Departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            {departments.map(d => (
              <SelectItem key={d._id} value={d._id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">
          {entries.length} doctor{entries.length !== 1 ? "s" : ""}
        </span>
      </div>

      {loading ? <SectionLoader lines={4} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       entries.length === 0 ? (
         <EmptyState icon={CalendarDays} title="No doctor schedules"
           description="Add doctors first, then configure their weekly availability here." />
       ) : (
         <div className="space-y-3">
           {entries.map(entry => {
             const doc = entry.doctor;
             const docName = nameOf(doc.userId as any);
             const deptName = typeof doc.departmentId === "object"
               ? (doc.departmentId as any)?.name : null;
             const isExpanded = expanded === String(doc._id);

             return (
               <Card key={String(doc._id)} className="overflow-hidden">
                 {/* Header row */}
                 <div
                   className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                   onClick={() => setExpanded(isExpanded ? null : String(doc._id))}
                 >
                   <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary font-bold text-sm">
                     {docName.charAt(0)}
                   </div>
                   <div className="flex-1 min-w-0">
                     <p className="font-semibold text-sm">{docName}</p>
                     <div className="flex flex-wrap items-center gap-2 mt-0.5">
                       {deptName && (
                         <span className="text-xs text-muted-foreground">{deptName}</span>
                       )}
                       {doc.specialization && (
                         <span className="text-xs text-muted-foreground">· {doc.specialization}</span>
                       )}
                     </div>
                   </div>

                   {/* Day chips */}
                   <div className="hidden sm:flex flex-wrap gap-1 max-w-xs">
                     {entry.schedules.length === 0 ? (
                       <span className="text-xs text-muted-foreground italic">No schedule set</span>
                     ) : (
                       entry.schedules.map(s => (
                         <span key={s._id}
                           className={`rounded-full px-2 py-0.5 text-[11px] font-semibold
                             ${s.isAvailable
                               ? "bg-emerald-100 text-emerald-800"
                               : "bg-muted text-muted-foreground line-through"}`}>
                           {DAY_SHORT[s.dayOfWeek]}
                         </span>
                       ))
                     )}
                   </div>

                   <div className="flex items-center gap-1 ml-auto shrink-0">
                     <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                       onClick={e => { e.stopPropagation(); openEdit(entry); }}>
                       <CalendarDays className="h-3 w-3" /> Edit
                     </Button>
                     <Button size="sm" variant="ghost" className="h-7 w-7 p-0"
                       onClick={e => {
                         e.stopPropagation();
                         setNewSlot(NEW_SLOT());
                         setAddSlot({ doctorId: String(doc._id), doctorName: docName });
                       }}>
                       <Plus className="h-3.5 w-3.5" />
                     </Button>
                     {isExpanded
                       ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                       : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                   </div>
                 </div>

                 {/* Expanded schedule detail */}
                 {isExpanded && (
                   <div className="border-t border-border bg-muted/20 px-4 py-3">
                     {entry.schedules.length === 0 ? (
                       <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                         <AlertCircle className="h-4 w-4" />
                         No schedule set. Click <strong>Edit</strong> to add weekly slots.
                       </div>
                     ) : (
                       <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                         {entry.schedules.map(s => (
                           <div key={s._id}
                             className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm
                               ${s.isAvailable ? "bg-white dark:bg-muted/40" : "bg-muted/30 opacity-60"}`}>
                             <div>
                               <div className="font-semibold">{DAYS[s.dayOfWeek]}</div>
                               <div className="text-xs text-muted-foreground flex items-center gap-1">
                                 <Clock className="h-3 w-3" />
                                 {s.startTime} – {s.endTime}
                               </div>
                               <div className="text-xs text-muted-foreground">
                                 {s.slotDurationMin} min · {computeSlots(s.startTime, s.endTime, s.slotDurationMin)} slots
                               </div>
                             </div>
                             <div className="flex flex-col items-end gap-1">
                               <Badge variant={s.isAvailable ? "success" : "secondary"} className="text-[10px]">
                                 {s.isAvailable ? "Available" : "Unavailable"}
                               </Badge>
                               <Button size="icon" variant="ghost"
                                 className="h-6 w-6 text-destructive"
                                 onClick={() => deleteSlot(s._id, docName)}>
                                 <Trash2 className="h-3 w-3" />
                               </Button>
                             </div>
                           </div>
                         ))}
                       </div>
                     )}
                   </div>
                 )}
               </Card>
             );
           })}
         </div>
       )
      }

      {/* ── Full-week Schedule Editor Dialog ── */}
      <Dialog open={!!editingDoc} onOpenChange={v => { if (!v) setEditingDoc(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4" />
              {editingDoc ? nameOf(editingDoc.doctor.userId as any) : ""} — Weekly Schedule
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Define the doctor's availability by day. Each day can appear only once. Changes replace the full schedule.
            </p>

            {drafts.length === 0 && (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No days configured. Click <strong>Add Day</strong> to start.
              </div>
            )}

            {drafts.map((d, i) => (
              <div key={i} className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{DAYS[d.dayOfWeek]}</span>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive"
                    onClick={() => removeDraft(i)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {/* Day picker */}
                  <div className="space-y-1">
                    <Label className="text-xs">Day</Label>
                    <Select value={String(d.dayOfWeek)}
                      onValueChange={v => updateDraft(i, "dayOfWeek", Number(v))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {DAYS.map((day, di) => (
                          <SelectItem key={di} value={String(di)}>{day}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* Start */}
                  <div className="space-y-1">
                    <Label className="text-xs">Start</Label>
                    <Input type="time" value={d.startTime}
                      onChange={e => updateDraft(i, "startTime", e.target.value)}
                      className="h-8 text-xs" />
                  </div>
                  {/* End */}
                  <div className="space-y-1">
                    <Label className="text-xs">End</Label>
                    <Input type="time" value={d.endTime}
                      onChange={e => updateDraft(i, "endTime", e.target.value)}
                      className="h-8 text-xs" />
                  </div>
                  {/* Slot duration */}
                  <div className="space-y-1">
                    <Label className="text-xs">Slot (min)</Label>
                    <Select value={String(d.slotDurationMin)}
                      onValueChange={v => updateDraft(i, "slotDurationMin", Number(v))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[10, 15, 20, 30, 45, 60].map(n => (
                          <SelectItem key={n} value={String(n)}>{n} min</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={d.isAvailable}
                      onChange={e => updateDraft(i, "isAvailable", e.target.checked)}
                      className="h-4 w-4 accent-primary" />
                    <span className="text-xs text-muted-foreground">Available for booking</span>
                  </label>
                  {d.startTime < d.endTime && (
                    <span className="text-xs text-muted-foreground">
                      {computeSlots(d.startTime, d.endTime, d.slotDurationMin)} slots
                    </span>
                  )}
                </div>
              </div>
            ))}

            <Button variant="outline" size="sm" className="gap-1.5 w-full" onClick={addDraft}>
              <Plus className="h-4 w-4" /> Add Day
            </Button>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditingDoc(null)}>Cancel</Button>
            <Button disabled={saving} onClick={saveSchedules} className="gap-1.5">
              <Save className="h-4 w-4" />
              {saving ? "Saving…" : "Save Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Quick Add Single Slot Dialog ── */}
      <Dialog open={!!addSlotDialog} onOpenChange={v => { if (!v) setAddSlot(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Schedule Slot — {addSlotDialog?.doctorName}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Day</Label>
              <Select value={String(newSlot.dayOfWeek)}
                onValueChange={v => setNewSlot(p => ({ ...p, dayOfWeek: Number(v) }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DAYS.map((day, i) => (
                    <SelectItem key={i} value={String(i)}>{day}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Start time</Label>
                <Input type="time" value={newSlot.startTime}
                  onChange={e => setNewSlot(p => ({ ...p, startTime: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>End time</Label>
                <Input type="time" value={newSlot.endTime}
                  onChange={e => setNewSlot(p => ({ ...p, endTime: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Slot duration (minutes)</Label>
              <Select value={String(newSlot.slotDurationMin)}
                onValueChange={v => setNewSlot(p => ({ ...p, slotDurationMin: Number(v) }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[10, 15, 20, 30, 45, 60].map(n => (
                    <SelectItem key={n} value={String(n)}>{n} min</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={newSlot.isAvailable}
                onChange={e => setNewSlot(p => ({ ...p, isAvailable: e.target.checked }))}
                className="h-4 w-4 accent-primary" />
              <span className="text-sm">Available for booking</span>
            </label>
            {newSlot.startTime < newSlot.endTime && (
              <p className="text-xs text-muted-foreground">
                {computeSlots(newSlot.startTime, newSlot.endTime, newSlot.slotDurationMin)} slots will be generated
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddSlot(null)}>Cancel</Button>
            <Button disabled={addingSlot} onClick={submitAddSlot}>
              {addingSlot ? "Adding…" : "Add Slot"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
