import { Receipt, CheckCircle2, Clock, XCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { useApi } from "@/hooks/useApi";
import { invoicesService } from "@/services/resources";
import { formatDate, money } from "@/lib/format";
import type { } from "@/types";

const STATUS_CFG = {
  unpaid:    { icon: Clock,         label: "Unpaid",    variant: "warning"  as const },
  paid:      { icon: CheckCircle2,  label: "Paid",      variant: "success"  as const },
  cancelled: { icon: XCircle,       label: "Cancelled", variant: "danger"   as const },
};

const TYPE_LABELS: Record<string, string> = {
  pharmacy: "Pharmacy",
  lab: "Laboratory",
  consultation: "Consultation",
  other: "Other",
};

export default function PatientBills() {
  const { data, loading, error, refetch } = useApi(
    () => invoicesService.list({ limit: 100 }),
    []
  );

  if (loading) return (
    <div className="space-y-6">
      <PageHeader title="My Bills" />
      {[1,2,3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
    </div>
  );

  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const invoices = data?.items ?? [];
  const unpaid = invoices.filter(i => i.status === "unpaid");
  const totalUnpaid = unpaid.reduce((s, i) => s + (i.totalAmount || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="My Bills" description="Invoices from pharmacy, lab and consultations." />

      {/* Summary banner */}
      {unpaid.length > 0 && (
        <Card className="border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Receipt className="h-5 w-5 text-amber-600" />
              <div>
                <p className="text-sm font-semibold text-amber-800">
                  {unpaid.length} unpaid bill{unpaid.length > 1 ? "s" : ""}
                </p>
                <p className="text-xs text-amber-700">Total outstanding: {money(totalUnpaid)}</p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {invoices.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No bills yet"
          description="Your pharmacy and lab invoices will appear here after services are rendered."
        />
      ) : (
        <div className="space-y-3">
          {invoices.map(inv => {
            const st = STATUS_CFG[inv.status] ?? STATUS_CFG.unpaid;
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
                        #{inv._id.slice(-8).toUpperCase()} · {formatDate(inv.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-foreground">{money(inv.totalAmount)}</p>
                    {inv.status === "unpaid" && (
                      <p className="text-xs text-amber-600">Payment pending</p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
