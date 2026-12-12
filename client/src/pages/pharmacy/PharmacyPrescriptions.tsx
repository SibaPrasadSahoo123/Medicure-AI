import { useState } from "react";
import { FileText, Eye, Pill, Search, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import { Badge }                   from "@/components/ui/badge";
import { Card }                     from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi }                  from "@/hooks/useApi";
import { pharmacyService }         from "@/services/resources";
import { apiErrorMessage }         from "@/services/api";
import { formatDate, nameOf }      from "@/lib/format";
import type { Prescription, PrescriptionItem, PrescriptionStats } from "@/types";

type StatusFilter = "all" | "created" | "approved" | "partial" | "dispensed";

interface PrescriptionDetail {
  prescription: Prescription;
  items: PrescriptionItem[];
}

interface Bundle {
  list: { items: Prescription[]; total: number; pages: number; page: number; limit: number; success: boolean };
  stats: PrescriptionStats;
}

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all",       label: "All"       },
  { value: "approved",  label: "Approved"  },
  { value: "partial",   label: "Partial"   },
  { value: "dispensed", label: "Dispensed" },
  { value: "created",   label: "Created"   },
];

/** Count shown on a filter button for a given status. */
function filterCount(stats: PrescriptionStats | undefined, f: StatusFilter): number | null {
  if (!stats) return null;
  switch (f) {
    case "all":       return stats.total;
    case "approved":  return stats.approved;
    case "partial":   return stats.partial;
    case "dispensed": return stats.dispensed;
    case "created":   return stats.created;
  }
}

export default function PharmacyPrescriptions() {
  const [page, setPage]           = useState(1);
  const [statusFilter, setStatus] = useState<StatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch]       = useState("");   // applied search
  const [detail, setDetail]       = useState<PrescriptionDetail | null>(null);
  const [loadingDetail, setLD]    = useState(false);

  // "all" sends no status param so the server returns every status
  const params: Record<string, unknown> = {
    page, limit: 20,
    ...(statusFilter !== "all" && { status: statusFilter }),
    ...(search && { search }),
  };

  const { data, loading, error, refetch } = useApi<Bundle>(
    async () => {
      const [list, statsRes] = await Promise.all([
        pharmacyService.listPrescriptions(params),
        pharmacyService.prescriptionStats(),
      ]);
      return { list, stats: statsRes.stats };
    },
    [page, statusFilter, search]
  );

  const items    = data?.list.items ?? [];
  const stats    = data?.stats;
  const awaiting = stats?.awaitingDispensing ?? 0;

  const applySearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const openDetail = async (rx: Prescription) => {
    setLD(true);
    try {
      const res = await pharmacyService.getPrescription(rx._id);
      setDetail({ prescription: res.prescription, items: res.items });
    } catch (e) { toast.error(apiErrorMessage(e, "Failed to load")); }
    finally { setLD(false); }
  };

  const columns: Column<Prescription>[] = [
    {
      key: "id", header: "Rx ID",
      render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient", header: "Patient",
      render: r => (
        <div>
          <span className="text-sm font-medium">{nameOf(r.patientId)}</span>
          {typeof r.patientId === "object" && r.patientId !== null && (
            <div className="text-xs text-muted-foreground">{(r.patientId as { email?: string }).email}</div>
          )}
        </div>
      ),
    },
    {
      key: "doctor", header: "Doctor",
      render: r => <span className="text-xs text-muted-foreground">{nameOf(r.doctorId)}</span>,
    },
    {
      key: "date", header: "Created",
      render: r => <span className="text-xs">{formatDate(r.createdAt)}</span>,
    },
    {
      key: "status", header: "Status",
      render: r => <PrescriptionStatusBadge status={r.status} />,
    },
    {
      key: "actions", header: "", className: "text-right",
      render: r => (
        <div className="flex justify-end gap-2">
          {/* Go to dispensing if approved/partial */}
          {["approved", "partial"].includes(r.status) && (
            <Button asChild size="sm" variant="default" className="h-7 gap-1">
              <Link to="/app/pharmacy/dispensing">
                <Pill className="h-3.5 w-3.5" /> Dispense
              </Link>
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => openDetail(r)}>
            <Eye className="h-3.5 w-3.5" /> View
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description={`${data?.list.total ?? 0} prescriptions`}
      />

      {/* Awaiting-dispensing banner */}
      {awaiting > 0 && (
        <Card className="border-amber-300 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="text-sm">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  {awaiting} prescription{awaiting !== 1 ? "s" : ""} awaiting dispensing
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Approved or partially dispensed prescriptions ready to hand out to patients.
                </p>
              </div>
            </div>
            <Button asChild size="sm" variant="outline" className="shrink-0 gap-1.5">
              <Link to="/app/pharmacy/dispensing">
                <Pill className="h-3.5 w-3.5" /> Open dispensing queue
              </Link>
            </Button>
          </div>
        </Card>
      )}

      {/* Search + status filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map(s => {
            const count = filterCount(stats, s.value);
            return (
              <Button
                key={s.value}
                size="sm"
                variant={statusFilter === s.value ? "default" : "outline"}
                onClick={() => { setStatus(s.value); setPage(1); }}
                className="text-xs h-9 gap-1.5"
              >
                {s.label}
                {count !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      statusFilter === s.value ? "bg-primary-foreground/20" : "bg-muted"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </Button>
            );
          })}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search patient name, email or Rx ID…"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") applySearch(); }}
            className="pl-8 h-9 text-sm pr-20"
          />
          <div className="absolute right-1 top-1 flex gap-1">
            {search && (
              <button
                type="button"
                className="rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted"
                title="Clear search"
                onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }}
              >
                ✕
              </button>
            )}
            <button
              type="button"
              className="rounded-md px-2 py-1 text-xs font-medium hover:bg-muted"
              onClick={applySearch}
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {loading ? <SectionLoader lines={4} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       items.length === 0 ? (
         <EmptyState
           icon={FileText}
           title={search
             ? "No prescriptions match your search"
             : statusFilter === "all"
               ? "No prescriptions"
               : `No ${statusFilter} prescriptions`}
           description="Prescriptions appear here once a doctor creates and approves them."
         />
       ) : (
         <DataTable columns={columns} data={items} empty="No prescriptions." />
       )
      }

      {/* Pagination */}
      {!loading && !error && (data?.list.pages ?? 0) > 1 && (
        <div className="flex justify-center gap-2">
          <Button size="sm" variant="outline" disabled={page === 1}
            onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span className="flex items-center text-sm text-muted-foreground">
            Page {page} / {data?.list.pages}
          </span>
          <Button size="sm" variant="outline" disabled={page >= (data?.list.pages ?? 1)}
            onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={v => { if (!v) setDetail(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Prescription — {detail?.prescription._id.slice(-6).toUpperCase()}
            </DialogTitle>
          </DialogHeader>

          {loadingDetail ? <SectionLoader lines={3} /> : detail && (
            <div className="space-y-5 text-sm">
              {/* Meta grid */}
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Patient</p>
                  <p className="font-medium">{nameOf(detail.prescription.patientId)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Prescribing Doctor</p>
                  <p className="font-medium">{nameOf(detail.prescription.doctorId)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date Issued</p>
                  <p>{formatDate(detail.prescription.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <div className="mt-0.5">
                    <PrescriptionStatusBadge status={detail.prescription.status} />
                  </div>
                </div>
                {detail.prescription.approvedBy && (
                  <div>
                    <p className="text-xs text-muted-foreground">Approved By</p>
                    <p>{nameOf(detail.prescription.approvedBy)}</p>
                  </div>
                )}
              </div>

              {/* Item progress summary */}
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-secondary transition-all"
                    style={{
                      width: `${
                        detail.items.length === 0
                          ? 0
                          : Math.round((detail.items.filter(i => i.isDispensed).length / detail.items.length) * 100)
                      }%`,
                    }}
                  />
                </div>
                <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                  {detail.items.filter(i => i.isDispensed).length}/{detail.items.length} items dispensed
                </span>
              </div>

              {/* Read-only note */}
              <p className="rounded-md border border-blue-300 bg-blue-50 dark:bg-blue-950/30 px-3 py-2 text-xs text-blue-800 dark:text-blue-300">
                ℹ Medicine names, dosages, and instructions are set by the doctor and are read-only. Pharmacy staff cannot change them.
              </p>

              {/* Line items */}
              <div>
                <p className="mb-2 font-medium">
                  Prescription Items ({detail.items.length})
                </p>
                {detail.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No items on this prescription.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.items.map((item, idx) => (
                      <div key={item._id} className="rounded-lg border border-border p-3">
                        <div className="flex items-start justify-between">
                          <div className="space-y-0.5 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium">
                                {idx + 1}. {item.medicineName}
                              </span>
                              {item.isDispensed ? (
                                <Badge variant="success" className="text-[10px]">Dispensed</Badge>
                              ) : (
                                <Badge variant="warning" className="text-[10px]">Pending</Badge>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 mt-1">
                              {item.dosage     && <span><b>Dosage:</b> {item.dosage}</span>}
                              {item.frequency  && <span><b>Frequency:</b> {item.frequency}</span>}
                              {item.duration   && <span><b>Duration:</b> {item.duration}</span>}
                              {item.quantity != null && <span><b>Qty:</b> {item.quantity}</span>}
                            </div>
                            {item.instructions && (
                              <p className="text-xs italic text-muted-foreground mt-1">
                                Instructions: {item.instructions}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Dispense button if applicable */}
              {["approved", "partial"].includes(detail.prescription.status) && (
                <div className="flex justify-end">
                  <Button asChild className="gap-1.5">
                    <Link to="/app/pharmacy/dispensing">
                      <Pill className="h-4 w-4" /> Go to Dispensing
                    </Link>
                  </Button>
                </div>
              )}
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
