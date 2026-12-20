import { useState } from "react";
import {
  Receipt, CheckCircle2, Clock, XCircle, Eye, Pill, Undo2, Printer, CreditCard, Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader }             from "@/components/shared/PageHeader";
import { Card }                   from "@/components/ui/card";
import { Badge }                  from "@/components/ui/badge";
import { Button }                 from "@/components/ui/button";
import { Skeleton }               from "@/components/ui/skeleton";
import { EmptyState }            from "@/components/shared/EmptyState";
import { ErrorState }            from "@/components/shared/ErrorState";
import { SectionLoader }         from "@/components/shared/SectionLoader";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  InvoiceStatusBadge,
  DispensingStatusBadge,
} from "@/components/shared/StatusBadge";
import { useApi }                from "@/hooks/useApi";
import { invoicesService, pharmacyService } from "@/services/resources";
import { paymentsService, startRazorpayCheckout } from "@/services/payments";
import { apiErrorMessage }       from "@/services/api";
import { formatDate, money, nameOf } from "@/lib/format";
import type { Invoice, InvoiceItem, Payment } from "@/types";


const STATUS_CFG: Record<string, { icon: typeof Clock; label: string; variant: "default" | "secondary" | "success" | "warning" | "danger" }> = {
  pending:   { icon: Clock,         label: "Pending",  variant: "warning" },
  unpaid:    { icon: Clock,         label: "Unpaid",   variant: "warning" },
  paid:      { icon: CheckCircle2,  label: "Paid",    variant: "success" },
  failed:    { icon: XCircle,       label: "Failed",   variant: "danger"  },
  refunded:  { icon: Undo2,         label: "Refunded", variant: "secondary" },
  cancelled: { icon: XCircle,       label: "Cancelled", variant: "danger" },
};

const TYPE_LABELS: Record<string, string> = {
  pharmacy: "Pharmacy",
  lab: "Laboratory",
  consultation: "Consultation",
  other: "Other",
};

interface InvoiceDetail { invoice: Invoice; items: InvoiceItem[] }

export default function PatientBills() {
  const [detail, setDetail]       = useState<InvoiceDetail | null>(null);
  const [loadingDetail, setLD]    = useState(false);
  const [payingId, setPayingId]   = useState<string | null>(null);

  const { data, loading, error, refetch } = useApi(
    () => invoicesService.list({ limit: 100 }), []
  );

  // Verified payment history (server-confirmed transactions only).
  const { data: payData, refetch: refetchPayments } = useApi(
    () => paymentsService.list({ limit: 50 }), []
  );


  // Patient dispensing history (7.5)
  const { data: dispData, loading: dispLoading } = useApi(
    () => pharmacyService.myDispensingHistory({ limit: 50 }), []
  );

  const openDetail = async (inv: Invoice) => {
    setLD(true);
    try {
      const res = await invoicesService.get(inv._id);
      setDetail({ invoice: res.invoice, items: res.items });
    } catch (e) { toast.error(apiErrorMessage(e, "Failed to load invoice")); }
    finally { setLD(false); }
  };

  const printInvoice = (inv: Invoice, items: InvoiceItem[]) => {
    const rows = items.map(it =>
      `<tr><td>${it.description}</td><td>${it.quantity}</td><td>${money(it.unitPrice)}</td><td>${money(it.totalAmount)}</td></tr>`
    ).join("");
    const html = `<!DOCTYPE html><html><head><title>Invoice</title>
<style>body{font-family:sans-serif;padding:32px}table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f5f5f5}</style></head><body>
<h2>Invoice ${inv.invoiceNumber ?? inv._id.slice(-6).toUpperCase()}</h2>
<p>Date: ${formatDate(inv.createdAt)} · Status: ${inv.status.toUpperCase()}</p>
<table><thead><tr><th>Item</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
<tbody>${rows}</tbody></table>
<p style="text-align:right;margin-top:16px;font-weight:bold">Total: ${money(inv.totalAmount)}</p>
</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); w.print(); }
  };

  const printReceipt = (p: Payment) => {
    const html = `<!DOCTYPE html><html><head><title>Receipt ${p.receiptNumber ?? ""}</title>
<style>body{font-family:sans-serif;padding:32px;max-width:640px;margin:0 auto}
h2{margin-bottom:2px}table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f5f5f5}
.muted{color:#666;font-size:12px}</style></head><body>
<h2>Medicure AI — Payment Receipt</h2>
<p class="muted">Receipt No: ${p.receiptNumber ?? p._id.slice(-6).toUpperCase()}</p>
<table>
<tr><th>Service</th><td>${p.serviceName ?? p.serviceType}</td></tr>
<tr><th>Amount</th><td>₹${(p.amountInr ?? p.amount / 100).toFixed(2)} ${p.currency}</td></tr>
<tr><th>Status</th><td>${p.status.toUpperCase()}</td></tr>
<tr><th>Razorpay Payment ID</th><td>${p.razorpayPaymentId ?? "—"}</td></tr>
<tr><th>Razorpay Order ID</th><td>${p.razorpayOrderId ?? "—"}</td></tr>
<tr><th>Method</th><td>${p.paymentMethod ?? "—"}</td></tr>
<tr><th>Date</th><td>${formatDate(p.createdAt)}</td></tr>
</table>
<p class="muted" style="margin-top:16px">This receipt confirms a server-verified payment.
For medical advice, always consult your doctor.</p>
</body></html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.write(html); w.document.close(); w.print(); }
  };

  /**
   * Pay Now — creates a server order (amount computed from the invoice),
   * opens Razorpay Checkout, then verifies the payment server-side.
   * The UI only marks anything as paid from the VERIFIED response.
   */
  const payNow = async (inv: Invoice) => {
    if (payingId) return; // prevent double submissions
    setPayingId(inv._id);
    try {
      const cfg = await paymentsService.config();
      if (!cfg.configured || !cfg.keyId) {
        toast.error("Online payment is not configured on this server yet. Please pay at the hospital desk.");
        return;
      }

      const order = await paymentsService.createOrder({
        serviceType: "invoice",
        serviceRefId: inv._id,
      });

      if (order.free || order.alreadyPaid) {
        toast.success(order.alreadyPaid ? "This bill is already paid." : "No payment required for this bill.");
        await Promise.all([refetch(), refetchPayments()]);
        return;
      }
      if (!order.orderId || !order.keyId) {
        toast.error("Could not start payment. Please try again.");
        return;
      }

      await startRazorpayCheckout({
        keyId: order.keyId,
        orderId: order.orderId,
        amountPaise: order.amount ?? 0,
        currency: order.currency,
        description: `Bill payment — ${inv.invoiceNumber ?? "Medicure bill"}`,
        onSuccess: async (rz) => {
          try {
            const verified = await paymentsService.verify({
              razorpay_order_id: rz.razorpay_order_id,
              razorpay_payment_id: rz.razorpay_payment_id,
              razorpay_signature: rz.razorpay_signature,
            });
            if (verified.verified) {
              toast.success(`Payment successful — receipt ${verified.payment.receiptNumber ?? ""}`);
              await Promise.all([refetch(), refetchPayments()]);
            } else {
              toast.error("Payment could not be verified. Nothing was marked paid — please retry.");
            }
          } catch (e) {
            toast.error(apiErrorMessage(e, "Payment verification failed. Please retry."));
          }
        },
        onDismiss: () => toast.info("Payment cancelled — you can retry anytime from Pay Now."),
      });
    } catch (e) {
      toast.error(apiErrorMessage(e, "Payment could not be started. Please retry."));
    } finally {
      setPayingId(null);
    }
  };

  if (loading) return (
    <div className="space-y-6">
      <PageHeader title="My Bills" />
      {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
    </div>
  );

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const invoices   = data?.items ?? [];
  const dispensings = dispData?.items ?? [];
  const unpaid      = invoices.filter(i => ["pending", "unpaid"].includes(i.status));
  const totalUnpaid = unpaid.reduce((s, i) => s + (i.totalAmount || 0), 0);

  return (
    <div className="space-y-8">
      <PageHeader title="My Bills" description="Pharmacy invoices, dispensing history and payment status." />

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Total Invoices",
            value: invoices.length,
            icon: Receipt,
            color: "text-primary bg-primary/10",
          },
          {
            label: "Paid",
            value: invoices.filter(i => i.status === "paid").length,
            icon: CheckCircle2,
            color: "text-emerald-600 bg-emerald-50",
          },
          {
            label: "Pending",
            value: unpaid.length,
            icon: Clock,
            color: "text-amber-600 bg-amber-50",
          },
          {
            label: "Total Outstanding",
            value: money(totalUnpaid),
            icon: Receipt,
            color: "text-red-600 bg-red-50",
            isMonetary: true,
          },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="flex items-center gap-3 p-4">
              <div className={`rounded-xl p-2.5 shrink-0 ${stat.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold">{stat.value}</p>
                <p className="truncate text-xs text-muted-foreground">{stat.label}</p>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Outstanding banner */}
      {unpaid.length > 0 && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-3">
            <Receipt className="h-5 w-5 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-amber-800">
                {unpaid.length} unpaid bill{unpaid.length > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-amber-700">Total outstanding: {money(totalUnpaid)}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Dispensing history (7.5) */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Pill className="h-4 w-4 text-secondary" />
          <h2 className="text-base font-semibold">Pharmacy Dispensing History</h2>
        </div>
        {dispLoading ? <SectionLoader lines={3} /> :
         dispensings.length === 0 ? (
          <EmptyState icon={Pill} title="No dispensing history"
            description="Your medicine dispensing records will appear here." />
         ) : (
          <div className="space-y-3">
            {dispensings.map(rec => (
              <Card key={rec._id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                      <Pill className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">
                        {rec.items.length} medicine{rec.items.length > 1 ? "s" : ""} dispensed
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(rec.createdAt)} · Pharmacist: {nameOf(rec.pharmacistId)}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {rec.items.slice(0, 4).map((it, i) => (
                          <span key={i} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                            {it.medicineName} ×{it.quantityDispensed}
                          </span>
                        ))}
                        {rec.items.length > 4 && (
                          <span className="text-[10px] text-muted-foreground">+{rec.items.length - 4} more</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-bold">{money(rec.totalAmount)}</p>
                    <DispensingStatusBadge status={rec.status} />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Invoices */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Receipt className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold">Invoices</h2>
        </div>
        {invoices.length === 0 ? (
          <EmptyState icon={Receipt} title="No bills yet"
            description="Your pharmacy and lab invoices will appear here after services are rendered." />
        ) : (
          <div className="space-y-3">
            {invoices.map(inv => {
              const st = STATUS_CFG[inv.status] ?? STATUS_CFG.pending;
              const Icon = st.icon;
              return (
                <Card key={inv._id} className="p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Receipt className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold">
                            {TYPE_LABELS[inv.type] ?? inv.type} Invoice
                          </p>
                          <Badge variant={st.variant} className="text-xs">
                            <Icon className="h-3 w-3" /> {st.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {inv.invoiceNumber ? `#${inv.invoiceNumber}` : `#${inv._id.slice(-8).toUpperCase()}`}
                          {" · "}{formatDate(inv.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-xl font-bold text-foreground">{money(inv.totalAmount)}</p>
                        {["pending", "unpaid"].includes(inv.status) && (
                          <p className="text-xs text-amber-600">Payment pending</p>
                        )}
                      </div>
                      {["pending", "unpaid"].includes(inv.status) && (
                        <Button size="sm" className="h-8 gap-1"
                          disabled={payingId === inv._id}
                          onClick={() => payNow(inv)}>
                          {payingId === inv._id ? (
                            <>
                              <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                              Paying…
                            </>
                          ) : (
                            <>
                              <CreditCard className="h-3.5 w-3.5" /> Pay Now
                            </>
                          )}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-8 gap-1"
                        onClick={() => openDetail(inv)}>
                        <Eye className="h-3.5 w-3.5" /> View
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Payment history — server-verified transactions only */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Wallet className="h-4 w-4 text-secondary" />
          <h2 className="text-base font-semibold">Payment History</h2>
        </div>
        {(payData?.items ?? []).length === 0 ? (
          <EmptyState icon={Wallet} title="No online payments yet"
            description="Your Razorpay payment receipts will appear here." />
        ) : (
          <div className="space-y-3">
            {(payData?.items ?? []).map(p => (
              <Card key={p._id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">
                        {p.serviceName ?? (p.serviceType === "appointment" ? "Consultation fee" : `${p.serviceType} payment`)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {p.receiptNumber ? `${p.receiptNumber} · ` : ""}{formatDate(p.createdAt)}
                        {p.razorpayPaymentId ? ` · ${p.razorpayPaymentId}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-bold">₹{(p.amountInr ?? p.amount / 100).toFixed(2)}</p>
                      <Badge variant={p.status === "captured" ? "success" : p.status === "failed" ? "danger" : "warning"} className="text-xs">
                        {p.status}
                      </Badge>
                    </div>
                    {p.status === "captured" && (
                      <Button size="sm" variant="outline" className="h-8 gap-1"
                        onClick={() => printReceipt(p)}>
                        <Printer className="h-3.5 w-3.5" /> Receipt
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Invoice detail dialog */}
      <Dialog open={!!detail} onOpenChange={v => { if (!v) setDetail(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Invoice {detail?.invoice.invoiceNumber ?? detail?.invoice._id.slice(-6).toUpperCase()}</DialogTitle>
          </DialogHeader>
          {loadingDetail ? <SectionLoader lines={3} /> : detail && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-3">
                <div><span className="text-muted-foreground">Date:</span> <span className="ml-1">{formatDate(detail.invoice.createdAt)}</span></div>
                <div><span className="text-muted-foreground">Status:</span> <span className="ml-1"><InvoiceStatusBadge status={detail.invoice.status} /></span></div>
              </div>
              <table className="w-full text-xs">
                <thead className="border-b">
                  <tr className="text-muted-foreground">
                    <th className="py-2 text-left">Item</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Price</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map(it => (
                    <tr key={it._id} className="border-b last:border-0">
                      <td className="py-2 font-medium">{it.description}</td>
                      <td className="py-2 text-right">{it.quantity}</td>
                      <td className="py-2 text-right">{money(it.unitPrice)}</td>
                      <td className="py-2 text-right font-semibold">{money(it.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{money(detail.invoice.subtotal ?? detail.invoice.totalAmount)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">GST</span><span>{money(detail.invoice.gstAmount ?? 0)}</span></div>
                <div className="flex justify-between font-bold border-t pt-1"><span>Total</span><span>{money(detail.invoice.totalAmount)}</span></div>
              </div>
            </div>
          )}
          <DialogFooter>
            {detail && (
              <Button variant="outline" className="gap-1.5"
                onClick={() => printInvoice(detail.invoice, detail.items)}>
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
