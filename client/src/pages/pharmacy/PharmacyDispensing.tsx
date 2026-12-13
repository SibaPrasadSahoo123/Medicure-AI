import { useState } from "react";
import { Pill, Search, Eye, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import { Badge }                   from "@/components/ui/badge";
import { Card }                    from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  PrescriptionStatusBadge,
  DispensingStatusBadge,
} from "@/components/shared/StatusBadge";
import { useApi }          from "@/hooks/useApi";
import { pharmacyService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { money, formatDate, nameOf } from "@/lib/format";
import type { Prescription, PrescriptionItem, Medicine, DispensingRecord } from "@/types";

type TabKey = "queue" | "history";

interface DispenseItem {
  prescriptionItemId: string;
  medicineName: string;
  medicineId?: string;
  quantityDispensed: number;
  availableStock?: number;
  unitPrice?: number;
  expiryDate?: string;
}

export default function PharmacyDispensing() {
  const [tab, setTab]           = useState<TabKey>("queue");
  const [rxSearch, setRxSearch] = useState("");
  const [rxPage, setRxPage]     = useState(1);
  const [hisPage, setHisPage]   = useState(1);

  // Dispense modal state
  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);
  const [rxItems, setRxItems]       = useState<PrescriptionItem[]>([]);
  const [invMatches, setInvMatches] = useState<Map<string, Medicine>>(new Map());
  const [dispItems, setDispItems]   = useState<DispenseItem[]>([]);
  const [dispNotes, setDispNotes]   = useState("");
  const [loadingRx, setLoadingRx]   = useState(false);
  const [dispensing, setDispensing] = useState(false);

  // History detail + cancel
  const [detailRec, setDetailRec]       = useState<DispensingRecord | null>(null);
  const [cancelDialog, setCancelDialog] = useState<DispensingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling]     = useState(false);

  // ── Queue: approved OR partial prescriptions only ─────────────────────
  const queueParams: Record<string, unknown> = {
    page: rxPage, limit: 20,
    status: "approved,partial",   // comma-separated, server splits it
    // Server-side search supports patient name/email, patient ObjectId,
    // and Rx ID suffix — no client-side format restriction needed.
    ...(rxSearch.trim() && { search: rxSearch.trim() }),
  };
  const { data: rxData, loading: rxLoading, error: rxError, refetch: rxRefetch } = useApi(
    () => pharmacyService.listPrescriptions(queueParams), [rxPage, rxSearch]
  );

  // ── History ───────────────────────────────────────────────────────────
  const { data: hisData, loading: hisLoading, error: hisError, refetch: hisRefetch } = useApi(
    () => pharmacyService.listDispensingRecords({ page: hisPage, limit: 20 }),
    [hisPage, tab]
  );

  // ── Open dispense modal ───────────────────────────────────────────────
  const openDispense = async (rx: Prescription) => {
    setLoadingRx(true);
    setSelectedRx(rx);
    setDispNotes("");
    try {
      const detail = await pharmacyService.getPrescription(rx._id);
      // Only items not yet dispensed
      const pending = detail.items.filter(i => !i.isDispensed);
      setRxItems(pending);

      if (pending.length === 0) {
        // Nothing left to hand out — drop this row from the queue view.
        if (detail.items.length === 0) {
          toast.error("This prescription has no medicine items — nothing to dispense.");
        } else {
          toast.info("All items in this prescription are already dispensed.");
        }
        setSelectedRx(null);
        rxRefetch();
        return;
      }

      // Look up each item in inventory
      const matchMap = new Map<string, Medicine>();
      await Promise.allSettled(
        pending.map(async item => {
          try {
            const inv = await pharmacyService.listMedicines({
              search: item.medicineName, limit: 1,
            });
            if (inv.items.length > 0) matchMap.set(item._id, inv.items[0]);
          } catch { /* not in inventory — allow dispense without stock check */ }
        })
      );
      setInvMatches(matchMap);

      setDispItems(
        pending.map(item => ({
          prescriptionItemId: item._id,
          medicineName:       item.medicineName,
          medicineId:         matchMap.get(item._id)?._id,
          quantityDispensed:  item.quantity ?? 1,
          availableStock:     matchMap.get(item._id)?.stockQty,
          unitPrice:          matchMap.get(item._id)?.price,
          expiryDate:         matchMap.get(item._id)?.expiryDate,
        }))
      );
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to load prescription"));
      setSelectedRx(null);
    } finally { setLoadingRx(false); }
  };

  const submitDispense = async () => {
    if (!selectedRx || dispItems.length === 0) return;

    // Client-side validation
    for (const di of dispItems) {
      if (di.quantityDispensed < 1) {
        toast.error(`Quantity for "${di.medicineName}" must be at least 1`); return;
      }
      if (di.availableStock !== undefined && di.quantityDispensed > di.availableStock) {
        toast.error(`Insufficient stock for "${di.medicineName}" — only ${di.availableStock} available`);
        return;
      }
      if (di.expiryDate && new Date(di.expiryDate) <= new Date()) {
        toast.error(`"${di.medicineName}" has expired — cannot dispense`); return;
      }
    }

    setDispensing(true);
    try {
      await pharmacyService.dispense({
        prescriptionId: selectedRx._id,
        items: dispItems.map(di => ({
          prescriptionItemId: di.prescriptionItemId,
          medicineName:       di.medicineName,
          medicineId:         di.medicineId,
          quantityDispensed:  di.quantityDispensed,
        })),
        notes: dispNotes || undefined,
      });
      toast.success("Dispensed successfully · invoice generated · patient notified");
      setSelectedRx(null);
      rxRefetch();
      hisRefetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Dispensing failed"));
    } finally { setDispensing(false); }
  };

  const submitCancel = async () => {
    if (!cancelDialog || !cancelReason.trim()) return;
    setCancelling(true);
    try {
      await pharmacyService.cancelDispensing(cancelDialog._id, cancelReason);
      toast.success("Dispensing cancelled");
      setCancelDialog(null); setCancelReason("");
      hisRefetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Cancel failed")); }
    finally { setCancelling(false); }
  };

  // ── Columns ───────────────────────────────────────────────────────────
  const queueCols: Column<Prescription>[] = [
    {
      key: "id", header: "Rx ID",
      render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient", header: "Patient",
      render: r => (
        <div>
          <span className="text-sm font-medium">{nameOf(r.patientId)}</span>
          <div className="text-xs text-muted-foreground">
            {typeof r.patientId === "object" ? (r.patientId as any).email : ""}
          </div>
        </div>
      ),
    },
    {
      key: "doctor", header: "Doctor",
      render: r => <span className="text-xs text-muted-foreground">{nameOf(r.doctorId)}</span>,
    },
    {
      key: "date", header: "Date",
      render: r => <span className="text-xs">{formatDate(r.createdAt)}</span>,
    },
    {
      key: "status", header: "Status",
      render: r => <PrescriptionStatusBadge status={r.status} />,
    },
    {
      key: "action", header: "", className: "text-right",
      render: r => (
        <Button size="sm" onClick={() => openDispense(r)}
          className="gap-1.5 bg-primary hover:bg-primary/90">
          <Pill className="h-3.5 w-3.5" /> Dispense
        </Button>
      ),
    },
  ];

  const hisCols: Column<DispensingRecord>[] = [
    {
      key: "id", header: "Record ID",
      render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient", header: "Patient",
      render: r => <span className="text-sm">{nameOf(r.patientId)}</span>,
    },
    {
      key: "pharma", header: "Pharmacist",
      render: r => <span className="text-xs text-muted-foreground">{nameOf(r.pharmacistId)}</span>,
    },
    {
      key: "date", header: "Date",
      render: r => <span className="text-xs">{formatDate(r.createdAt)}</span>,
    },
    {
      key: "amount", header: "Amount",
      render: r => <span className="font-semibold">{money(r.totalAmount)}</span>,
    },
    {
      key: "status", header: "Status",
      render: r => <DispensingStatusBadge status={r.status} />,
    },
    {
      key: "actions", header: "", className: "text-right",
      render: r => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" className="h-7 gap-1"
            onClick={() => setDetailRec(r)}>
            <Eye className="h-3.5 w-3.5" /> Details
          </Button>
          {["pending", "processing"].includes(r.status) && (
            <Button size="sm" variant="ghost" className="h-7 text-destructive"
              onClick={() => { setCancelDialog(r); setCancelReason(""); }}>
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  const queueCount  = rxData?.total ?? 0;
  const historyCount = hisData?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dispensing"
        description="Process approved prescriptions, check stock, and track dispensing history."
        actions={<Pill className="h-4 w-4 text-primary" />}
      />

      {/* Tabs */}
      <div className="flex gap-0 border-b border-border">
        {([
          { key: "queue",   label: "Dispensing Queue",   count: queueCount },
          { key: "history", label: "Dispensing History", count: historyCount },
        ] as { key: TabKey; label: string; count: number }[]).map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 pb-2.5 px-4 text-sm font-medium border-b-2 transition-colors
              ${t.key === tab
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t.label}
            {t.count > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold
                ${t.key === tab ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Queue tab ── */}
      {tab === "queue" && (
        <>
          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by patient name, email or Rx ID…"
              value={rxSearch}
              onChange={e => { setRxSearch(e.target.value); setRxPage(1); }}
              className="pl-8 h-9 text-sm"
            />
          </div>

          {rxLoading ? <SectionLoader lines={4} /> :
           rxError   ? <ErrorState message={rxError} onRetry={rxRefetch} /> :
           (rxData?.items ?? []).length === 0 ? (
             <EmptyState
               icon={CheckCircle2}
               title="No prescriptions in queue"
               description="All approved prescriptions have been dispensed. New ones will appear here once a doctor approves them."
             />
           ) : (
             <DataTable columns={queueCols} data={rxData!.items} empty="No prescriptions." />
           )
          }

          {!rxLoading && !rxError && (rxData?.pages ?? 0) > 1 && (
            <div className="flex justify-center gap-2">
              <Button size="sm" variant="outline" disabled={rxPage === 1}
                onClick={() => setRxPage(p => p - 1)}>Previous</Button>
              <span className="flex items-center text-sm text-muted-foreground">
                Page {rxPage} / {rxData?.pages}
              </span>
              <Button size="sm" variant="outline" disabled={rxPage >= (rxData?.pages ?? 1)}
                onClick={() => setRxPage(p => p + 1)}>Next</Button>
            </div>
          )}
        </>
      )}

      {/* ── History tab ── */}
      {tab === "history" && (
        <>
          {hisLoading ? <SectionLoader lines={4} /> :
           hisError   ? <ErrorState message={hisError} onRetry={hisRefetch} /> :
           (hisData?.items ?? []).length === 0 ? (
             <EmptyState icon={Pill} title="No dispensing records"
               description="Records appear after medicines are dispensed." />
           ) : (
             <DataTable columns={hisCols} data={hisData!.items} empty="No records." />
           )
          }

          {!hisLoading && !hisError && (hisData?.pages ?? 0) > 1 && (
            <div className="flex justify-center gap-2">
              <Button size="sm" variant="outline" disabled={hisPage === 1}
                onClick={() => setHisPage(p => p - 1)}>Previous</Button>
              <span className="flex items-center text-sm text-muted-foreground">
                Page {hisPage} / {hisData?.pages}
              </span>
              <Button size="sm" variant="outline" disabled={hisPage >= (hisData?.pages ?? 1)}
                onClick={() => setHisPage(p => p + 1)}>Next</Button>
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════════════════════════════════════════
          DISPENSE DIALOG
      ═══════════════════════════════════════════════════════════ */}
      <Dialog open={!!selectedRx} onOpenChange={v => { if (!v) setSelectedRx(null); }}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pill className="h-4 w-4 text-primary" />
              Dispense — Rx {selectedRx?._id.slice(-6).toUpperCase()}
            </DialogTitle>
          </DialogHeader>

          {loadingRx ? (
            <div className="py-8"><SectionLoader lines={3} /></div>
          ) : (
            <div className="space-y-4">
              {/* Prescription meta */}
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/40 p-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Patient</p>
                  <p className="font-semibold">{nameOf(selectedRx?.patientId)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Doctor</p>
                  <p className="font-semibold">{nameOf(selectedRx?.doctorId)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  {selectedRx && <PrescriptionStatusBadge status={selectedRx.status} />}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date</p>
                  <p>{formatDate(selectedRx?.createdAt)}</p>
                </div>
              </div>

              {/* Doctor-authorised notice */}
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  Medicine names, dosages, and instructions are prescribed by the doctor and <strong>cannot be changed</strong>.
                  You may only adjust the quantity to dispense.
                </span>
              </div>

              {/* Medicine items */}
              {rxItems.length === 0 ? (
                <div className="rounded-lg border p-6 text-center text-sm text-muted-foreground">
                  All items in this prescription have already been dispensed.
                </div>
              ) : (
                <div className="space-y-3">
                  {rxItems.map(item => {
                    const di    = dispItems.find(d => d.prescriptionItemId === item._id);
                    const match = invMatches.get(item._id);
                    const isExpired = match?.expiryDate
                      ? new Date(match.expiryDate) <= new Date() : false;
                    const insufficient = match && di
                      ? di.quantityDispensed > match.stockQty : false;

                    return (
                      <Card key={item._id}
                        className={`p-4 ${isExpired || insufficient ? "border-red-300 bg-red-50/40 dark:bg-red-950/20" : ""}`}>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          {/* Left: medicine info */}
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center flex-wrap gap-2">
                              <span className="font-semibold text-sm">{item.medicineName}</span>
                              {match ? (
                                <Badge variant="secondary" className="text-[10px]">
                                  In Inventory
                                </Badge>
                              ) : (
                                <Badge variant="warning" className="text-[10px]">
                                  Not in Inventory
                                </Badge>
                              )}
                              {isExpired && (
                                <Badge variant="danger" className="text-[10px]">EXPIRED</Badge>
                              )}
                            </div>

                            {/* Doctor-prescribed info (read-only) */}
                            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4">
                              {item.dosage    && <span><b>Dosage:</b> {item.dosage}</span>}
                              {item.frequency && <span><b>Freq:</b> {item.frequency}</span>}
                              {item.duration  && <span><b>Duration:</b> {item.duration}</span>}
                              {item.quantity  != null && <span><b>Prescribed qty:</b> {item.quantity}</span>}
                            </div>

                            {item.instructions && (
                              <p className="text-xs italic text-muted-foreground">
                                Instructions: {item.instructions}
                              </p>
                            )}

                            {/* Inventory info */}
                            {match && (
                              <div className="text-xs flex flex-wrap gap-x-4 mt-1">
                                <span className={insufficient ? "text-red-600 font-semibold" : "text-muted-foreground"}>
                                  Stock: {match.stockQty} {match.unit}
                                </span>
                                <span className="text-muted-foreground">
                                  Price: {money(match.price)}/{match.unit}
                                </span>
                                {match.expiryDate && (
                                  <span className={isExpired ? "text-red-600 font-semibold" : "text-muted-foreground"}>
                                    Exp: {new Date(match.expiryDate).toLocaleDateString("en-IN")}
                                  </span>
                                )}
                              </div>
                            )}

                            {insufficient && (
                              <p className="text-xs text-red-600 font-medium">
                                ⚠ Requested qty exceeds available stock ({match!.stockQty})
                              </p>
                            )}
                          </div>

                          {/* Right: quantity input */}
                          <div className="flex items-center gap-2 shrink-0">
                            <Label className="text-xs whitespace-nowrap text-muted-foreground">
                              Qty to dispense:
                            </Label>
                            <Input
                              type="number"
                              min={1}
                              max={match?.stockQty ?? undefined}
                              value={di?.quantityDispensed ?? item.quantity ?? 1}
                              onChange={e => {
                                const v = Math.max(1, +e.target.value);
                                setDispItems(prev => prev.map(d =>
                                  d.prescriptionItemId === item._id
                                    ? { ...d, quantityDispensed: v }
                                    : d
                                ));
                              }}
                              className={`w-20 h-9 text-sm ${insufficient ? "border-red-400" : ""}`}
                            />
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Cost estimate */}
              {dispItems.some(d => d.unitPrice) && (
                <div className="rounded-xl border bg-muted/30 p-4 text-sm space-y-1.5">
                  <p className="font-semibold">Cost Estimate</p>
                  {dispItems.map(di => di.unitPrice ? (
                    <div key={di.prescriptionItemId}
                      className="flex justify-between text-xs text-muted-foreground">
                      <span>{di.medicineName} × {di.quantityDispensed}</span>
                      <span>{money(di.unitPrice * di.quantityDispensed)}</span>
                    </div>
                  ) : null)}
                  <div className="flex justify-between font-bold border-t pt-1.5 text-sm">
                    <span>Subtotal (before GST)</span>
                    <span>
                      {money(dispItems.reduce((s, d) => s + (d.unitPrice ?? 0) * d.quantityDispensed, 0))}
                    </span>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-1">
                <Label className="text-sm">Notes <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  value={dispNotes}
                  onChange={e => setDispNotes(e.target.value)}
                  placeholder="Any notes for this dispensing…"
                />
              </div>
            </div>
          )}

          <DialogFooter className="mt-4 gap-2">
            <Button variant="outline" onClick={() => setSelectedRx(null)}>
              Cancel
            </Button>
            <Button
              onClick={submitDispense}
              disabled={dispensing || loadingRx || rxItems.length === 0}
              className="gap-1.5">
              {dispensing ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Dispensing…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Dispense
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Dispensing Detail Dialog ═══ */}
      <Dialog open={!!detailRec} onOpenChange={v => { if (!v) setDetailRec(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Dispensing Record — {detailRec?._id.slice(-6).toUpperCase()}
            </DialogTitle>
          </DialogHeader>
          {detailRec && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Patient</p>
                  <p className="font-medium">{nameOf(detailRec.patientId)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Pharmacist</p>
                  <p>{nameOf(detailRec.pharmacistId)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date</p>
                  <p>{formatDate(detailRec.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <div className="mt-0.5">
                    <DispensingStatusBadge status={detailRec.status} />
                  </div>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-muted-foreground">Total Amount</p>
                  <p className="font-bold text-base">{money(detailRec.totalAmount)}</p>
                </div>
                {detailRec.notes && (
                  <div className="col-span-2">
                    <p className="text-xs text-muted-foreground">Notes</p>
                    <p>{detailRec.notes}</p>
                  </div>
                )}
                {detailRec.cancelReason && (
                  <div className="col-span-2 text-red-600">
                    <p className="text-xs font-medium">Cancel Reason</p>
                    <p>{detailRec.cancelReason}</p>
                  </div>
                )}
              </div>

              <div>
                <p className="mb-2 font-medium">Items Dispensed ({detailRec.items.length})</p>
                <div className="space-y-1.5">
                  {detailRec.items.map((item, i) => (
                    <div key={i}
                      className="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2 text-xs">
                      <span className="font-medium">{item.medicineName}</span>
                      <span className="text-muted-foreground">
                        ×{item.quantityDispensed} (req: {item.quantityRequested})
                      </span>
                      <span className="font-semibold">
                        {money(item.unitPrice * item.quantityDispensed)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailRec(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Cancel Dialog ═══ */}
      <Dialog open={!!cancelDialog} onOpenChange={v => { if (!v) setCancelDialog(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel Dispensing</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Record: <span className="font-mono">{cancelDialog?._id.slice(-6).toUpperCase()}</span>
            </p>
            <div className="space-y-1">
              <Label>Reason <span className="text-destructive">*</span></Label>
              <Input
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Enter cancellation reason…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialog(null)}>Back</Button>
            <Button
              variant="destructive"
              disabled={!cancelReason.trim() || cancelling}
              onClick={submitCancel}>
              {cancelling ? "Cancelling…" : "Confirm Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
