import { useState } from "react";
import { History as HistoryIcon, Eye, Search, Calendar } from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { DispensingStatusBadge }  from "@/components/shared/StatusBadge";
import { useApi }                  from "@/hooks/useApi";
import { pharmacyService }         from "@/services/resources";
import { apiErrorMessage }         from "@/services/api";
import { money, formatDateTime, nameOf } from "@/lib/format";
import type { DispensingRecord }  from "@/types";

type StatusFilter = "all" | "pending" | "processing" | "partially_dispensed" | "dispensed" | "cancelled";

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: "All",
  pending: "Pending",
  processing: "Processing",
  partially_dispensed: "Partial",
  dispensed: "Dispensed",
  cancelled: "Cancelled",
};

export default function PharmacyHistory() {
  const [page, setPage]           = useState(1);
  const [status, setStatus]       = useState<StatusFilter>("all");
  const [patientId, setPatientId] = useState("");
  const [medicine, setMedicine]   = useState("");
  const [from, setFrom]           = useState("");
  const [to, setTo]              = useState("");

  const [detail, setDetail]       = useState<DispensingRecord | null>(null);
  const [loadingDetail, setLD]    = useState(false);

  const params: Record<string, unknown> = {
    page, limit: 20,
    ...(status !== "all"    && { status }),
    ...(patientId.trim()   && { patientId: patientId.trim() }),
    ...(medicine.trim()    && { medicine: medicine.trim() }),
    ...(from               && { from }),
    ...(to                 && { to }),
  };

  const { data, loading, error, refetch } = useApi(
    () => pharmacyService.listDispensingRecords(params),
    [page, status, patientId, medicine, from, to]
  );

  const openDetail = async (rec: DispensingRecord) => {
    setLD(true);
    try {
      const res = await pharmacyService.getDispensingRecord(rec._id);
      setDetail(res.record);
    } catch (e) { toast.error(apiErrorMessage(e, "Failed to load record")); }
    finally { setLD(false); }
  };

  const columns: Column<DispensingRecord>[] = [
    { key: "id",     header: "Record",    render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "patient",header: "Patient",    render: r => <span className="text-sm">{nameOf(r.patientId)}</span> },
    { key: "pharma",header: "Pharmacist", render: r => <span className="text-xs text-muted-foreground">{nameOf(r.pharmacistId)}</span> },
    {
      key: "meds",  header: "Medicines",
      render: r => (
        <div className="flex flex-wrap gap-1">
          {r.items.slice(0, 3).map((it, i) => (
            <span key={i} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">{it.medicineName}</span>
          ))}
          {r.items.length > 3 && <span className="text-[10px] text-muted-foreground">+{r.items.length - 3} more</span>}
        </div>
      ),
    },
    { key: "date",   header: "Date",    render: r => <span className="text-xs">{formatDateTime(r.createdAt)}</span> },
    { key: "amount", header: "Amount",  render: r => <span className="font-semibold">{money(r.totalAmount)}</span> },
    { key: "status", header: "Status",  render: r => <DispensingStatusBadge status={r.status} /> },
    {
      key: "actions", header: "", className: "text-right",
      render: r => (
        <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => openDetail(r)}>
          <Eye className="h-3.5 w-3.5" /> View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dispensing History"
        description={`${data?.total ?? 0} records`}
        actions={<HistoryIcon className="h-4 w-4 text-primary" />}
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px]">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Filter by patient ID…"
            value={patientId}
            onChange={e => { setPatientId(e.target.value); setPage(1); }}
            className="pl-8 h-9 text-sm"
          />
        </div>

        <div className="relative min-w-[160px]">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Filter by medicine…"
            value={medicine}
            onChange={e => { setMedicine(e.target.value); setPage(1); }}
            className="pl-8 h-9 text-sm"
          />
        </div>

        <div className="flex items-center gap-1">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <Input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1); }}
            className="h-9 text-xs w-[140px]" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1); }}
            className="h-9 text-xs w-[140px]" />
        </div>

        {(Object.keys(STATUS_LABELS) as StatusFilter[]).map(s => (
          <Button key={s} size="sm" variant={status === s ? "default" : "outline"}
            onClick={() => { setStatus(s); setPage(1); }}
            className="text-xs h-9">{STATUS_LABELS[s]}</Button>
        ))}
      </div>

      {loading  ? <SectionLoader lines={5} /> :
       error     ? <ErrorState message={error} onRetry={refetch} /> :
       (data?.items ?? []).length === 0
         ? <EmptyState icon={HistoryIcon} title="No dispensing history" description="Records appear once medicines are dispensed." />
         : <DataTable columns={columns} data={data!.items} empty="No records." />
      }

      {/* Pagination */}
      {!loading && !error && (data?.pages ?? 0) > 1 && (
        <div className="flex justify-center gap-2">
          <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span className="flex items-center text-sm text-muted-foreground">Page {page} / {data?.pages}</span>
          <Button size="sm" variant="outline" disabled={page >= (data?.pages ?? 1)} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={v => { if (!v) setDetail(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dispensing Record — {detail?._id.slice(-6).toUpperCase()}</DialogTitle>
          </DialogHeader>
          {loadingDetail ? <SectionLoader lines={3} /> : detail && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3">
                <div><span className="text-muted-foreground">Patient:</span> <span className="font-medium ml-1">{nameOf(detail.patientId)}</span></div>
                <div><span className="text-muted-foreground">Pharmacist:</span> <span className="ml-1">{nameOf(detail.pharmacistId)}</span></div>
                <div><span className="text-muted-foreground">Date:</span> <span className="ml-1">{formatDateTime(detail.createdAt)}</span></div>
                <div><span className="text-muted-foreground">Status:</span> <span className="ml-1"><DispensingStatusBadge status={detail.status} /></span></div>
                <div><span className="text-muted-foreground">Total:</span> <span className="font-semibold ml-1">{money(detail.totalAmount)}</span></div>
                <div>
                  <span className="text-muted-foreground">Invoice:</span>
                  <span className="font-mono text-xs ml-1">
                    {detail.invoiceId && typeof detail.invoiceId === "object"
                      ? (detail.invoiceId as { invoiceNumber?: string }).invoiceNumber
                      : "—"}
                  </span>
                </div>
                {detail.notes        && <div className="col-span-2"><span className="text-muted-foreground">Notes:</span> <span className="ml-1">{detail.notes}</span></div>}
                {detail.cancelReason && <div className="col-span-2 text-red-600">Cancel reason: {detail.cancelReason}</div>}
              </div>
              <div>
                <p className="mb-2 font-medium">Items</p>
                <div className="space-y-1">
                  {detail.items.map((item, i) => (
                    <div key={i} className="flex justify-between rounded border bg-muted/20 px-3 py-2 text-xs">
                      <span className="font-medium">{item.medicineName}</span>
                      <span>req {item.quantityRequested} · disp {item.quantityDispensed}</span>
                      <span>{money(item.unitPrice * item.quantityDispensed)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
