import { useState } from "react";
import {
  Receipt, Eye, CheckCircle, Printer, Search,
  IndianRupee, Clock, BadgeCheck, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { StatCard }                from "@/components/shared/StatCard";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import { Label }                   from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { InvoiceStatusBadge }      from "@/components/shared/StatusBadge";
import { useApi }                  from "@/hooks/useApi";
import { pharmacyService }         from "@/services/resources";
import { apiErrorMessage }         from "@/services/api";
import { money, formatDate, formatDateTime, nameOf } from "@/lib/format";
import type { Invoice, InvoiceItem, InvoiceStats, ListResponse } from "@/types";

type StatusFilter = "all" | "pending" | "paid" | "refunded";

interface InvoiceDetail {
  invoice: Invoice;
  items: InvoiceItem[];
}

interface Bundle {
  list: ListResponse<Invoice>;
  stats: InvoiceStats;
}

export default function PharmacyBills() {
  const [page, setPage]           = useState(1);
  const [statusFilter, setStatus] = useState<StatusFilter>("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch]       = useState("");

  const [detail, setDetail]       = useState<InvoiceDetail | null>(null);
  const [loadingDetail, setLD]    = useState(false);

  // Mark paid dialog
  const [payDialog, setPayDialog] = useState<Invoice | null>(null);
  const [payNotes, setPayNotes]   = useState("");
  const [marking, setMarking]     = useState(false);

  const params: Record<string, unknown> = {
    page, limit: 20,
    ...(statusFilter !== "all" && { status: statusFilter }),
    ...(search && { search }),
  };

  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [list, statsRes] = await Promise.all([
      pharmacyService.listInvoices(params),
      pharmacyService.invoiceStats(),
    ]);
    return { list, stats: statsRes.stats };
  }, [page, statusFilter, search]);

  const stats = data?.stats;

  const applySearch = () => { setSearch(searchInput.trim()); setPage(1); };

  const openDetail = async (inv: Invoice) => {
    setLD(true);
    try {
      const res = await pharmacyService.getInvoice(inv._id);
      setDetail({ invoice: res.invoice, items: res.items });
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to load invoice"));
    } finally { setLD(false); }
  };

  const submitMarkPaid = async () => {
    if (!payDialog) return;
    setMarking(true);
    try {
      await pharmacyService.markInvoicePaid(payDialog._id, {
        notes: payNotes.trim() || undefined,
      });
      toast.success("Invoice marked as paid");
      setPayDialog(null);
      setPayNotes("");
      refetch();
      // Refresh open detail if it was this invoice
      if (detail?.invoice._id === payDialog._id) {
        const res = await pharmacyService.getInvoice(payDialog._id);
        setDetail({ invoice: res.invoice, items: res.items });
      }
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to mark as paid"));
    } finally { setMarking(false); }
  };

  const printInvoice = (inv: Invoice, items: InvoiceItem[]) => {
    const rows = items.map(it =>
      `<tr>
        <td>${it.description}</td>
        <td style="text-align:right">${it.quantity}</td>
        <td style="text-align:right">₹${it.unitPrice.toLocaleString("en-IN")}</td>
        <td style="text-align:right">${it.gstPercent ?? 0}%<br><small style="color:#888">₹${(it.gstAmount ?? 0).toLocaleString("en-IN")}</small></td>
        <td style="text-align:right;font-weight:600">₹${it.totalAmount.toLocaleString("en-IN")}</td>
      </tr>`
    ).join("");

    const isPaid = inv.status === "paid";
    const html = `<!DOCTYPE html>
<html><head><title>Invoice ${inv.invoiceNumber ?? inv._id.slice(-6)}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:Arial,sans-serif;padding:40px;color:#111;font-size:14px}
  h1{margin:0;font-size:22px;color:#1a3c5e}
  .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px;padding-bottom:16px;border-bottom:2px solid #1a3c5e}
  .brand{color:#888;font-size:12px;margin-top:4px}
  .meta{text-align:right}
  .meta p{margin:3px 0}
  .status-paid{display:inline-block;padding:3px 10px;border-radius:4px;background:#d1fae5;color:#065f46;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase}
  .status-pending{display:inline-block;padding:3px 10px;border-radius:4px;background:#fef3c7;color:#92400e;font-size:11px;font-weight:700;letter-spacing:.5px;text-transform:uppercase}
  .patient-row{display:flex;gap:40px;background:#f8fafc;padding:14px 16px;border-radius:6px;margin-bottom:20px}
  .patient-row .field p.label{margin:0;font-size:11px;color:#888;text-transform:uppercase;letter-spacing:.4px}
  .patient-row .field p.val{margin:4px 0 0;font-weight:600}
  table{width:100%;border-collapse:collapse;margin-bottom:20px}
  th{background:#1a3c5e;color:#fff;padding:9px 10px;text-align:left;font-size:12px}
  th:not(:first-child){text-align:right}
  td{padding:9px 10px;border-bottom:1px solid #eee;font-size:13px}
  .totals{margin-left:auto;width:280px}
  .totals table{margin:0}
  .totals td{padding:5px 10px;border:none}
  .totals .grand{font-size:16px;font-weight:700;border-top:2px solid #1a3c5e}
  .watermark{position:fixed;top:40%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);font-size:90px;font-weight:900;color:rgba(5,150,105,.08);pointer-events:none;z-index:0;letter-spacing:8px}
  .footer{margin-top:32px;padding-top:12px;border-top:1px solid #eee;font-size:11px;color:#aaa;text-align:center}
  @media print{body{padding:20px}.watermark{position:fixed}}
</style></head>
<body>
${isPaid ? '<div class="watermark">PAID</div>' : ""}
<div class="header">
  <div>
    <h1>Pharmacy Invoice</h1>
    <div class="brand">Medicure AI · Care Hospital</div>
  </div>
  <div class="meta">
    <p><strong>Invoice #:</strong> ${inv.invoiceNumber ?? inv._id.slice(-6).toUpperCase()}</p>
    <p><strong>Date:</strong> ${formatDate(inv.createdAt)}</p>
    <p class="status-${inv.status}">${inv.status.toUpperCase()}</p>
    ${isPaid && inv.paidAt ? `<p style="font-size:12px;color:#888">Paid: ${formatDate(inv.paidAt)}</p>` : ""}
  </div>
</div>

<div class="patient-row">
  <div class="field"><p class="label">Patient</p><p class="val">${nameOf(inv.patientId)}</p></div>
  <div class="field"><p class="label">Generated By</p><p class="val">${nameOf(inv.generatedBy ?? "")}</p></div>
  ${inv.prescriptionId ? `<div class="field"><p class="label">Prescription</p><p class="val">${String(inv.prescriptionId).slice(-6).toUpperCase()}</p></div>` : ""}
</div>

<table>
  <thead><tr><th>Medicine / Description</th><th>Qty</th><th>Unit Price</th><th>GST</th><th>Total</th></tr></thead>
  <tbody>${rows}</tbody>
</table>

<div class="totals">
  <table>
    <tr><td style="color:#666">Subtotal</td><td style="text-align:right">₹${(inv.subtotal ?? 0).toLocaleString("en-IN")}</td></tr>
    <tr><td style="color:#666">GST</td><td style="text-align:right">₹${(inv.gstAmount ?? 0).toLocaleString("en-IN")}</td></tr>
    <tr class="grand"><td>Total</td><td style="text-align:right">₹${inv.totalAmount.toLocaleString("en-IN")}</td></tr>
  </table>
</div>

${inv.notes ? `<p style="margin-top:20px;font-size:12px;color:#666;font-style:italic">Notes: ${inv.notes}</p>` : ""}

<div class="footer">This is a computer-generated invoice. · Medicure AI</div>
<script>window.onload=function(){window.print()}</script>
</body></html>`;

    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); }
  };

  const STATUS_FILTERS: { value: StatusFilter; label: string; count?: number }[] = [
    { value: "all",      label: "All Bills",  count: stats?.total },
    { value: "pending",  label: "Pending",    count: stats?.pending },
    { value: "paid",     label: "Paid",       count: stats?.paid },
    { value: "refunded", label: "Refunded",   count: stats?.refunded },
  ];

  const columns: Column<Invoice>[] = [
    {
      key: "inv", header: "Invoice #",
      render: r => <span className="font-mono text-xs font-semibold">{r.invoiceNumber ?? r._id.slice(-6).toUpperCase()}</span>,
    },
    {
      key: "patient", header: "Patient",
      render: r => (
        <div>
          <div className="text-sm font-medium">{nameOf(r.patientId)}</div>
          {typeof r.patientId === "object" && r.patientId !== null && (
            <div className="text-xs text-muted-foreground">{(r.patientId as { email?: string }).email}</div>
          )}
        </div>
      ),
    },
    {
      key: "date", header: "Date",
      render: r => <span className="text-xs">{formatDate(r.createdAt)}</span>,
    },
    {
      key: "amount", header: "Amount",
      render: r => (
        <div>
          <div className="font-semibold">{money(r.totalAmount)}</div>
          {(r.gstAmount ?? 0) > 0 && (
            <div className="text-xs text-muted-foreground">incl. GST {money(r.gstAmount)}</div>
          )}
        </div>
      ),
    },
    {
      key: "status", header: "Status",
      render: r => <InvoiceStatusBadge status={r.status} />,
    },
    {
      key: "action", header: "", className: "text-right",
      render: r => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" className="h-7 gap-1" onClick={() => openDetail(r)}>
            <Eye className="h-3.5 w-3.5" /> View
          </Button>
          {r.status === "pending" || r.status === "unpaid" ? (
            <Button
              size="sm" variant="ghost"
              className="h-7 gap-1 text-emerald-700 hover:text-emerald-800"
              onClick={() => { setPayDialog(r); setPayNotes(""); }}
            >
              <CheckCircle className="h-3.5 w-3.5" /> Mark Paid
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy Bills"
        description={`${data?.list.total ?? 0} invoices`}
      />

      {/* Stat cards */}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total Revenue"   value={money(stats.totalRevenue)}   icon={IndianRupee}  accent="teal" />
          <StatCard label="Paid"            value={money(stats.paidAmount)}      icon={BadgeCheck}   accent="navy" />
          <StatCard label="Pending Amount"  value={money(stats.pendingAmount)}   icon={Clock}        accent="teal" />
          <StatCard label="Pending Bills"   value={String(stats.pending)}        icon={Receipt}      accent="navy" />
        </div>
      )}

      {/* Search + filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map(s => (
            <Button
              key={s.value}
              size="sm"
              variant={statusFilter === s.value ? "default" : "outline"}
              onClick={() => { setStatus(s.value); setPage(1); }}
              className="text-xs h-9 gap-1.5"
            >
              {s.label}
              {s.count !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${statusFilter === s.value ? "bg-primary-foreground/20" : "bg-muted"}`}>
                  {s.count}
                </span>
              )}
            </Button>
          ))}
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search patient, invoice #…"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") applySearch(); }}
            className="pl-8 h-9 text-sm pr-16"
          />
          <div className="absolute right-1 top-1 flex gap-1">
            {search && (
              <button type="button"
                className="rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted"
                onClick={() => { setSearchInput(""); setSearch(""); setPage(1); }}>
                ✕
              </button>
            )}
            <button type="button"
              className="rounded-md px-2 py-1 text-xs font-medium hover:bg-muted"
              onClick={applySearch}>
              Go
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      {loading ? <SectionLoader lines={4} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       (data?.list.items ?? []).length === 0 ? (
         <EmptyState
           icon={Receipt}
           title={search ? "No bills match your search" : "No bills yet"}
           description="Bills are generated automatically when medicines are dispensed."
         />
       ) : (
         <DataTable columns={columns} data={data!.list.items} empty="No bills." />
       )}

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

      {/* ═══ Invoice Detail Dialog ═══ */}
      <Dialog open={!!detail} onOpenChange={v => { if (!v) setDetail(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              Invoice {detail?.invoice.invoiceNumber ?? detail?.invoice._id.slice(-6).toUpperCase()}
            </DialogTitle>
          </DialogHeader>

          {loadingDetail ? <SectionLoader lines={4} /> : detail && (
            <div className="space-y-5 text-sm">
              {/* Meta */}
              <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Patient</p>
                  <p className="font-medium">{nameOf(detail.invoice.patientId)}</p>
                  {typeof detail.invoice.patientId === "object" && detail.invoice.patientId !== null && (
                    <p className="text-xs text-muted-foreground">{(detail.invoice.patientId as { email?: string }).email}</p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Generated By</p>
                  <p className="font-medium">{nameOf(detail.invoice.generatedBy ?? "")}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date</p>
                  <p>{formatDate(detail.invoice.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <InvoiceStatusBadge status={detail.invoice.status} />
                    {detail.invoice.status === "paid" && detail.invoice.paidAt && (
                      <span className="text-xs text-muted-foreground">
                        {formatDateTime(detail.invoice.paidAt)}
                      </span>
                    )}
                  </div>
                </div>
                {detail.invoice.prescriptionId && (
                  <div>
                    <p className="text-xs text-muted-foreground">Prescription</p>
                    <p className="font-mono text-xs">{String(detail.invoice.prescriptionId).slice(-6).toUpperCase()}</p>
                  </div>
                )}
              </div>

              {/* Line items table */}
              <div>
                <p className="mb-2 font-medium">Items ({detail.items.length})</p>
                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-xs">
                    <thead className="border-b bg-muted/40">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold text-muted-foreground">Medicine</th>
                        <th className="px-3 py-2 text-right font-semibold text-muted-foreground">Qty</th>
                        <th className="px-3 py-2 text-right font-semibold text-muted-foreground">Unit Price</th>
                        <th className="px-3 py-2 text-right font-semibold text-muted-foreground">GST</th>
                        <th className="px-3 py-2 text-right font-semibold text-muted-foreground">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.length === 0 ? (
                        <tr><td colSpan={5} className="px-3 py-4 text-center text-muted-foreground">No items</td></tr>
                      ) : detail.items.map(item => (
                        <tr key={item._id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                          <td className="px-3 py-2.5 font-medium">{item.description}</td>
                          <td className="px-3 py-2.5 text-right">{item.quantity}</td>
                          <td className="px-3 py-2.5 text-right">{money(item.unitPrice)}</td>
                          <td className="px-3 py-2.5 text-right">
                            {item.gstPercent ?? 0}%
                            <span className="text-muted-foreground ml-1">({money(item.gstAmount)})</span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold">{money(item.totalAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totals */}
              <div className="ml-auto w-64 rounded-lg border bg-muted/30 p-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{money(detail.invoice.subtotal ?? 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">GST</span>
                  <span>{money(detail.invoice.gstAmount ?? 0)}</span>
                </div>
                <div className="flex justify-between font-bold text-base border-t pt-2">
                  <span>Total</span>
                  <span>{money(detail.invoice.totalAmount)}</span>
                </div>
              </div>

              {detail.invoice.notes && (
                <p className="text-xs text-muted-foreground italic">Notes: {detail.invoice.notes}</p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 flex-wrap">
            {detail?.invoice.status === "pending" || detail?.invoice.status === "unpaid" ? (
              <Button
                onClick={() => { setPayDialog(detail!.invoice); setPayNotes(""); }}
                className="gap-1.5"
              >
                <CheckCircle className="h-4 w-4" /> Mark as Paid
              </Button>
            ) : null}
            {detail && (
              <Button variant="outline" className="gap-1.5"
                onClick={() => printInvoice(detail.invoice, detail.items)}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            )}
            <Button variant="outline" onClick={() => {
              const id = detail?.invoice._id;
              setDetail(null);
              if (id) refetch();
            }}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ═══ Mark Paid Dialog ═══ */}
      {payDialog && (
        <Dialog open onOpenChange={() => { setPayDialog(null); setPayNotes(""); }}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-emerald-600" />
                Mark Invoice as Paid
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-1 text-sm">
              <div className="rounded-lg bg-muted/40 p-3 space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Invoice</span>
                  <span className="font-mono font-semibold">
                    {payDialog.invoiceNumber ?? payDialog._id.slice(-6).toUpperCase()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Patient</span>
                  <span className="font-medium">{nameOf(payDialog.patientId)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-bold text-base">{money(payDialog.totalAmount)}</span>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  Payment notes <span className="font-normal">(optional)</span>
                </Label>
                <Input
                  placeholder="e.g. Cash received, UPI ref #…"
                  value={payNotes}
                  onChange={e => setPayNotes(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setPayDialog(null); setPayNotes(""); }}>
                Cancel
              </Button>
              <Button disabled={marking} onClick={submitMarkPaid} className="gap-1.5">
                {marking
                  ? <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Saving…</>
                  : <><CheckCircle className="h-3.5 w-3.5" /> Confirm Payment</>
                }
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
