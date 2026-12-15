import { useState } from "react";
import { FileText, Plus, Trash2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import { Label }                   from "@/components/ui/label";
import { Badge }                   from "@/components/ui/badge";
import { Card }                    from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi }                  from "@/hooks/useApi";
import { prescriptionsService, appointmentsService } from "@/services/resources";
import { apiErrorMessage }         from "@/services/api";
import { formatDate, nameOf }      from "@/lib/format";
import type { Prescription, Appointment } from "@/types";

interface RxItem {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: number;
  instructions: string;
}

const EMPTY_ITEM: RxItem = {
  medicineName: "", dosage: "", frequency: "", duration: "", quantity: 1, instructions: "",
};

export default function Prescriptions() {
  const [acting,  setActing]  = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);

  // Create Rx form state
  const [selAppt,  setSelAppt]  = useState<string>("");   // selected appointment / patient
  const [rxItems,  setRxItems]  = useState<RxItem[]>([{ ...EMPTY_ITEM }]);
  const [creating, setCreating] = useState(false);

  const { data, loading, error, refetch } = useApi(
    () => prescriptionsService.list({ limit: 100 }), []
  );

  // Load today's appointments so the doctor can link a prescription to a patient
  const { data: apptData } = useApi(
    () => appointmentsService.list({ limit: 100 }),
    []
  );
  const confirmedAppts = (apptData?.items ?? []).filter(
    a => ["confirmed", "in_consultation"].includes(a.status)
  );

  const approve = async (id: string) => {
    setActing(id);
    try {
      await prescriptionsService.approve(id);
      toast.success("Prescription approved");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to approve"));
    } finally {
      setActing(null);
    }
  };

  const addItem = () => setRxItems(p => [...p, { ...EMPTY_ITEM }]);
  const removeItem = (i: number) => setRxItems(p => p.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof RxItem, value: string | number) =>
    setRxItems(p => p.map((item, idx) => idx === i ? { ...item, [field]: value } : item));

  const submitCreate = async () => {
    if (!selAppt) { toast.error("Select a patient appointment first."); return; }
    if (rxItems.some(it => !it.medicineName.trim())) {
      toast.error("All medicine items must have a name."); return;
    }

    const appt = confirmedAppts.find(a => a._id === selAppt);
    if (!appt) { toast.error("Selected appointment not found."); return; }

    const patientId   = typeof appt.patientId   === "object" ? (appt.patientId as { _id: string })._id : appt.patientId;
    const hospitalId  = typeof appt.hospitalId  === "object" ? (appt.hospitalId  as { _id: string })._id : appt.hospitalId;

    setCreating(true);
    try {
      await prescriptionsService.create({
        patientId,
        hospitalId,
        items: rxItems.map(it => ({
          medicineName: it.medicineName.trim(),
          dosage:       it.dosage       || undefined,
          frequency:    it.frequency    || undefined,
          duration:     it.duration     || undefined,
          quantity:     it.quantity     || undefined,
          instructions: it.instructions || undefined,
        })),
      });
      toast.success("Prescription created successfully.");
      setShowNew(false);
      setSelAppt("");
      setRxItems([{ ...EMPTY_ITEM }]);
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to create prescription"));
    } finally {
      setCreating(false);
    }
  };

  const columns: Column<Prescription>[] = [
    {
      key: "id", header: "Rx ID",
      render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient", header: "Patient",
      render: r => <span className="font-medium">{nameOf(r.patientId)}</span>,
    },
    {
      key: "date", header: "Created",
      render: r => formatDate(r.createdAt),
    },
    {
      key: "status", header: "Status",
      render: r => <PrescriptionStatusBadge status={r.status} />,
    },
    {
      key: "actions", header: "", className: "text-right",
      render: r =>
        r.status === "created" ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => approve(r._id)}>
            <CheckCircle2 className="h-3.5 w-3.5" />
            {acting === r._id ? "Approving…" : "Approve"}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground capitalize">{r.status}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description={`${data?.total ?? 0} prescriptions`}
        actions={
          <Button size="sm" className="gap-1.5" onClick={() => setShowNew(true)}>
            <Plus className="h-4 w-4" /> New Prescription
          </Button>
        }
      />

      {loading ? <SectionLoader lines={4} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       (data?.items ?? []).length === 0 ? (
         <EmptyState
           icon={FileText}
           title="No prescriptions yet"
           description='Click "New Prescription" to create one for a confirmed appointment.'
         />
       ) : (
         <DataTable columns={columns} data={data!.items} empty="No prescriptions." />
       )
      }

      {/* ── Create Prescription Dialog ── */}
      <Dialog open={showNew} onOpenChange={v => { if (!v) setShowNew(false); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              New Prescription
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            {/* Patient / Appointment selector */}
            <div className="space-y-1.5">
              <Label>Patient (from confirmed appointments) <span className="text-destructive">*</span></Label>
              {confirmedAppts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
                  No confirmed or in-consultation appointments right now. Confirm an appointment first.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {confirmedAppts.map((a: Appointment) => (
                    <button
                      key={a._id}
                      type="button"
                      onClick={() => setSelAppt(a._id)}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all hover:border-primary/50 ${
                        selAppt === a._id
                          ? "border-primary bg-primary/5 ring-1 ring-primary"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{nameOf(a.patientId)}</p>
                        <p className="text-xs text-muted-foreground">
                          {String(a.slot.date).slice(0, 10)} · {a.slot.startTime}
                        </p>
                        {a.reason && (
                          <p className="text-xs italic text-muted-foreground truncate">"{a.reason}"</p>
                        )}
                      </div>
                      {selAppt === a._id && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Medicine items */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <Label>Medicine Items <span className="text-destructive">*</span></Label>
                <Button type="button" size="sm" variant="outline" className="h-7 gap-1" onClick={addItem}>
                  <Plus className="h-3.5 w-3.5" /> Add item
                </Button>
              </div>

              <div className="space-y-3">
                {rxItems.map((item, i) => (
                  <Card key={i} className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                        Item {i + 1}
                      </span>
                      {rxItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(i)}
                          className="text-destructive hover:text-destructive/80"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-xs">Medicine Name <span className="text-destructive">*</span></Label>
                        <Input
                          placeholder="e.g. Paracetamol 500mg"
                          value={item.medicineName}
                          onChange={e => updateItem(i, "medicineName", e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Dosage</Label>
                        <Input placeholder="e.g. 1 tablet" value={item.dosage}
                          onChange={e => updateItem(i, "dosage", e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Frequency</Label>
                        <Input placeholder="e.g. Twice daily" value={item.frequency}
                          onChange={e => updateItem(i, "frequency", e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Duration</Label>
                        <Input placeholder="e.g. 7 days" value={item.duration}
                          onChange={e => updateItem(i, "duration", e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Quantity</Label>
                        <Input type="number" min={1} value={item.quantity}
                          onChange={e => updateItem(i, "quantity", parseInt(e.target.value) || 1)} />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-xs">Instructions</Label>
                        <Input placeholder="e.g. After meals" value={item.instructions}
                          onChange={e => updateItem(i, "instructions", e.target.value)} />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-blue-300 bg-blue-50 dark:bg-blue-950/30 px-3 py-2.5 text-xs text-blue-800 dark:text-blue-300">
              ℹ The prescription is saved in <Badge variant="warning" className="text-[10px] mx-0.5">Created</Badge> status.
              Click <strong>Approve</strong> from the list to make it available to pharmacy staff.
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button
              onClick={submitCreate}
              disabled={creating || !selAppt || rxItems.every(it => !it.medicineName.trim())}
            >
              {creating ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Creating…
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  Create Prescription
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
