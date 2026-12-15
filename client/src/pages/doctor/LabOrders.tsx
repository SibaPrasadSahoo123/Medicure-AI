import { useState } from "react";
import { FlaskConical, Plus, CheckCircle2 } from "lucide-react";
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
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LabStatusBadge } from "@/components/shared/StatusBadge";
import { useApi }         from "@/hooks/useApi";
import { labService, appointmentsService } from "@/services/resources";
import { apiErrorMessage }         from "@/services/api";
import { formatDate, nameOf }      from "@/lib/format";
import type { LabOrder, Appointment } from "@/types";

const COMMON_TESTS = [
  "Complete Blood Count (CBC)",
  "Lipid Profile",
  "Blood Glucose (Fasting)",
  "HbA1c",
  "Liver Function Test (LFT)",
  "Kidney Function Test (KFT)",
  "Thyroid Function Test (TFT)",
  "ECG",
  "Chest X-Ray",
  "Urine Routine",
];

export default function DoctorLabOrders() {
  const [showNew,  setShowNew]  = useState(false);
  const [selAppt,  setSelAppt]  = useState("");
  const [testName, setTestName] = useState("");
  const [testCode, setTestCode] = useState("");
  const [priority, setPriority] = useState<"routine" | "urgent">("routine");
  const [creating, setCreating] = useState(false);

  const { data, loading, error, refetch } = useApi(
    () => labService.listOrders({ limit: 100 }), []
  );

  const { data: apptData } = useApi(
    () => appointmentsService.list({ limit: 100 }),
    []
  );
  const confirmedAppts = (apptData?.items ?? []).filter(
    a => ["confirmed", "in_consultation"].includes(a.status)
  );

  const submitOrder = async () => {
    if (!selAppt)         { toast.error("Select a patient appointment first."); return; }
    if (!testName.trim()) { toast.error("Enter the test name."); return; }

    const appt = confirmedAppts.find(a => a._id === selAppt);
    if (!appt) { toast.error("Selected appointment not found."); return; }

    const patientId  = typeof appt.patientId  === "object" ? (appt.patientId  as { _id: string })._id : appt.patientId;
    const hospitalId = typeof appt.hospitalId === "object" ? (appt.hospitalId as { _id: string })._id : appt.hospitalId;

    setCreating(true);
    try {
      await labService.createOrder({
        patientId,
        hospitalId,
        testName:  testName.trim(),
        testCode:  testCode.trim() || undefined,
        priority,
      });
      toast.success("Lab order created and sent to laboratory staff.");
      setShowNew(false);
      setSelAppt(""); setTestName(""); setTestCode(""); setPriority("routine");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to create lab order"));
    } finally {
      setCreating(false);
    }
  };

  const columns: Column<LabOrder>[] = [
    {
      key: "id", header: "ID",
      render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient", header: "Patient",
      render: r => <span className="font-medium">{nameOf(r.patientId)}</span>,
    },
    {
      key: "test", header: "Test",
      render: r => r.testName,
    },
    {
      key: "priority", header: "Priority",
      render: r => r.priority
        ? <Badge variant={r.priority === "urgent" ? "danger" : "outline"} className="capitalize">{r.priority}</Badge>
        : <span className="text-muted-foreground">—</span>,
    },
    {
      key: "date", header: "Ordered",
      render: r => formatDate(r.createdAt),
    },
    {
      key: "status", header: "Status",
      render: r => <LabStatusBadge status={r.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lab Orders"
        description={`${data?.total ?? 0} orders`}
        actions={
          <Button size="sm" className="gap-1.5" onClick={() => setShowNew(true)}>
            <Plus className="h-4 w-4" /> Order Lab Test
          </Button>
        }
      />

      {loading ? <SectionLoader lines={4} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       (data?.items ?? []).length === 0 ? (
         <EmptyState
           icon={FlaskConical}
           title="No lab orders"
           description='Click "Order Lab Test" to request a test for a patient.'
         />
       ) : (
         <DataTable columns={columns} data={data!.items} empty="No orders." />
       )
      }

      {/* ── New Lab Order Dialog ── */}
      <Dialog open={showNew} onOpenChange={v => { if (!v) setShowNew(false); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-primary" />
              Order Lab Test
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Patient selector */}
            <div className="space-y-1.5">
              <Label>Patient <span className="text-destructive">*</span></Label>
              {confirmedAppts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
                  No confirmed or in-consultation appointments.
                </p>
              ) : (
                <Select value={selAppt} onValueChange={setSelAppt}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select patient appointment" />
                  </SelectTrigger>
                  <SelectContent>
                    {confirmedAppts.map((a: Appointment) => (
                      <SelectItem key={a._id} value={a._id}>
                        {nameOf(a.patientId)} · {String(a.slot.date).slice(0, 10)} {a.slot.startTime}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Test name */}
            <div className="space-y-1.5">
              <Label>Test Name <span className="text-destructive">*</span></Label>
              <Input
                placeholder="e.g. Complete Blood Count"
                value={testName}
                onChange={e => setTestName(e.target.value)}
                list="common-tests"
              />
              <datalist id="common-tests">
                {COMMON_TESTS.map(t => <option key={t} value={t} />)}
              </datalist>
            </div>

            {/* Test code */}
            <div className="space-y-1.5">
              <Label>Test Code (optional)</Label>
              <Input
                placeholder="e.g. CBC-01"
                value={testCode}
                onChange={e => setTestCode(e.target.value)}
              />
            </div>

            {/* Priority */}
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={v => setPriority(v as "routine" | "urgent")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="routine">Routine</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button
              onClick={submitOrder}
              disabled={creating || !selAppt || !testName.trim()}
            >
              {creating ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Creating…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Place Order
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
