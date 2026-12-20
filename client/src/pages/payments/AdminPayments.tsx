import { useState } from "react";
import {
  CreditCard, CheckCircle2, Clock, XCircle, Undo2, Search, Eye, Printer, Wallet,
} from "lucide-react";
import { PageHeader }     from "@/components/shared/PageHeader";
import { Card }           from "@/components/ui/card";
import { Badge }          from "@/components/ui/badge";
import { Button }         from "@/components/ui/button";
import { Input }          from "@/components/ui/input";
import { Label }          from "@/components/ui/label";
import { Skeleton }       from "@/components/ui/skeleton";
import { EmptyState }     from "@/components/shared/EmptyState";
import { ErrorState }     from "@/components/shared/ErrorState";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useApi }                  from "@/hooks/useApi";
import { paymentsService }         from "@/services/payments";
import { formatDate, nameOf }      from "@/lib/format";
import type { Payment }            from "@/types";

const STATUS_VARIANT: Record<string, "success" | "warning" | "danger" | "secondary"> = {
  captured:   "success",
  authorized: "warning",
  pending:    "warning",
  created:    "warning",
  failed:     "danger",
  refunded:   "secondary",
};

const SERVICE_LABEL: Record<string, string> = {
  appointment: "Appointment",
  invoice:    "Hospital bill",
  lab:        "Lab test",
  pharmacy:   "Pharmacy",
};

const STATUS_FILTERS = [
  { value: "all",           label: "All statuses" },
  { value: "captured",      label: "Successful" },
  { value: "pending",      label: "Pending" },
  { value: "authorized",    label: "Authorized" },
  { value: "failed",       label: "Failed" },
  { value: "refunded",     label: "Refunded" },
];

const TYPE_FILTERS = [
  { value: "all",         label: "All services" },
  { value: "appointment", label: "Appointments" },
  { value: "invoice",     label: "Hospital bills" },
  { value: "lab",         label: "Lab tests" },
  { value: "pharmacy",    label: "Pharmacy" },
];

const iconFor = (s: string) =>
  s === "captured" ? CheckCircle2 : s === "refunded" ? Undo2 : s === "failed" ? XCircle : Clock;

export default function AdminPayments() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter]     = useState("all");
  const [q, setQ]                       = useState("");
  const [detail, setDetail]             = useState<Payment | null>(null);

  const params = {
    limit: 100,
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(typeFilter !== "all" ? { serviceType: typeFilter } : {}),
    ...(q.trim() ? { q: q.trim() } : {}),
  };

  const { data, loading, error, refetch } = useApi(
    () => paymentsService.list(params),
    [statusFilter, typeFilter, q]
  );

  const payments = data?.items ?? [];

  const revenue = payments
    .filter(p => p.status === "captured")
    .reduce((s, p) => s + (p.amountInr ?? p.amount / 100), 0);

  const printDetail = (p: Payment) => {
    const html = `<!DOCTYPE html><html><head><title>Transaction ${p.receiptNumber ?? ""}</title>
<style>body{font-family:sans-serif;padding:32px}table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f5f5f5}</style></head><body>
<h2>Medicure AI — Payment Transaction</h2>
<table>
<tr><th>Receipt</th><td>${p.receiptNumber ?? "—"}</td></tr>
<tr><th>Patient</th><td>${nameOf(p.patientId)}</td></tr>
<tr><th>Service</th><td>${p.serviceName ?? SERVICE_LABEL[p.serviceType] ?? p.serviceType}</td></tr>
<tr><th>Amount</th><td>₹${(p.amountInr ?? p.amount / 100).toFixed(2)}</td></tr>
<tr><th>Status</th><td>${p.status.toUpperCase()}</td></tr>
<tr><th>Razorpay Payment</th><td>${p.razorpayPaymentId ?? "—"}</td></tr>
<tr><th>Razorpay Order</th><td>${p.razorpayOrderId ?? "—"}</td></tr>
<tr><th>Method</th><td>${p.paymentMethod ?? "—"}</td></tr>
<tr><th>Date</th><td>${formatDate(p.createdAt)}</td></tr>
</table></body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); w.print(); }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Payment Management"
        description="All Razorpay transactions across appointments, bills, lab tests and pharmacy."
      />

      {/* Filters */}
      <Card className="grid gap-4 p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Search</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Receipt, order or payment id…"
              className="pl-9"
              value={q}
              onChange={e => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</Label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map(f => (
                <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Service</Label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TYPE_FILTERS.map(f => (
                <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Transactions", value: String(payments.length), icon: CreditCard, color: "text-primary bg-primary/10" },
          { label: "Successful", value: String(payments.filter(p => p.status === "captured").length), icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
          { label: "Failed / Refunded", value: String(payments.filter(p => ["failed", "refunded"].includes(p.status)).length), icon: XCircle, color: "text-red-600 bg-red-50" },
          { label: "Collected", value: `₹${revenue.toFixed(2)}`, icon: Wallet, color: "text-secondary bg-secondary/10" },
        ].map(s => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="flex items-center gap-3 p-4">
              <div className={`rounded-xl p-2.5 shrink-0 ${s.color}`}><Icon className="h-5 w-5" /></div>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{s.value}</p>
                <p className="truncate text-xs text-muted-foreground">{s.label}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Transactions */}
      {loading ? (
        [1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full rounded-xl" />)
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : payments.length === 0 ? (
        <EmptyState icon={CreditCard} title="No transactions found"
          description="Razorpay payments will appear here once patients start paying online." />
      ) : (
        <div className="space-y-3">
          {payments.map(p => {
            const Icon = iconFor(p.status);
            return (
              <Card key={p._id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{nameOf(p.patientId)}</p>
                      <p className="text-xs text-muted-foreground">
                        {SERVICE_LABEL[p.serviceType] ?? p.serviceType}
                        {" · "}{p.receiptNumber ?? p._id.slice(-8).toUpperCase()}
                        {" · "}{formatDate(p.createdAt)}
                      </p>
                      {p.razorpayPaymentId && (
                        <p className="text-[11px] text-muted-foreground">{p.razorpayPaymentId}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-bold">₹{(p.amountInr ?? p.amount / 100).toFixed(2)}</p>
                      <Badge variant={STATUS_VARIANT[p.status] ?? "warning"} className="text-xs">
                        <Icon className="h-3 w-3" /> {p.status}
                      </Badge>
                    </div>
                    <Button size="sm" variant="ghost" className="h-8 gap-1" onClick={() => setDetail(p)}>
                      <Eye className="h-3.5 w-3.5" /> View
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detail dialog */}
      <Dialog open={!!detail} onOpenChange={v => { if (!v) setDetail(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Transaction {detail?.receiptNumber ?? ""}</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-2 rounded-lg bg-muted/40 p-3 text-sm">
              {[
                ["Patient", nameOf(detail.patientId)],
                ["Service", detail.serviceName ?? SERVICE_LABEL[detail.serviceType] ?? detail.serviceType],
                ["Amount", `₹${(detail.amountInr ?? detail.amount / 100).toFixed(2)} ${detail.currency}`],
                ["Status", detail.status],
                ["Method", detail.paymentMethod ?? "—"],
                ["Razorpay order", detail.razorpayOrderId ?? "—"],
                ["Razorpay payment", detail.razorpayPaymentId ?? "—"],
                ["Refund status", detail.status === "refunded" ? "Refunded" : "Not refunded"],
                ["Date", formatDate(detail.createdAt)],
                ...(detail.failureReason ? [["Failure reason", detail.failureReason]] : []),
              ].map(([k, v]) => (
                <div key={String(k)} className="flex justify-between gap-4">
                  <span className="text-muted-foreground">{k}</span>
                  <span className="text-right font-medium">{v}</span>
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            {detail && (
              <Button variant="outline" className="gap-1.5" onClick={() => printDetail(detail)}>
                <Printer className="h-4 w-4" /> Print
              </Button>
            )}
            <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
