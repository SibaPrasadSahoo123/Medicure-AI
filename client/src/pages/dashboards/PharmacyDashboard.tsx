import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Pill, Receipt } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState } from "@/components/shared/ErrorState";
import { StatCard } from "@/components/shared/StatCard";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PrescriptionStatusBadge } from "@/components/shared/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { pharmacyService, prescriptionsService, invoicesService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { getIcon } from "@/lib/icons";
import { money, formatDate } from "@/lib/format";
import type { Invoice, ListResponse, Prescription } from "@/types";
import type { Stat } from "@/data/demo";

interface Bundle {
  prescriptions: ListResponse<Prescription>;
  invoices: ListResponse<Invoice>;
}

export default function PharmacyDashboard() {
  const [acting, setActing] = useState<string | null>(null);
  const { data, loading, error, refetch } = useApi<Bundle>(async () => {
    const [prescriptions, invoices] = await Promise.all([
      pharmacyService.listPrescriptions({ limit: 100 }),
      invoicesService.list({ limit: 100 }),
    ]);
    return { prescriptions, invoices };
  });

  const dispense = async (id: string) => {
    setActing(id);
    try {
      const detail = await prescriptionsService.get(id);
      const items = detail.items.map((i) => ({ medicineName: i.medicineName, quantity: i.quantity ?? 1 }));
      await pharmacyService.dispense({ prescriptionId: id, items });
      toast.success("Medicines dispensed · invoice generated");
      refetch();
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to dispense"));
    } finally {
      setActing(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Pharmacy" />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Pharmacy" />
        <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />
      </div>
    );
  }

  const approved = data.prescriptions.items.filter((p) => p.status === "approved").length;
  const dispensed = data.prescriptions.items.filter((p) => p.status === "dispensed").length;
  const partial = data.prescriptions.items.filter((p) => p.status === "partial").length;
  const pharmacyInvoices = data.invoices.items.filter((i) => i.type === "pharmacy");

  const stats: Stat[] = [
    { label: "Pending Dispense", value: String(approved), icon: "FileText" },
    { label: "Dispensed", value: String(dispensed), icon: "Pill" },
    { label: "Partial", value: String(partial), icon: "ClipboardList" },
    { label: "Pharmacy Bills", value: String(pharmacyInvoices.length), icon: "Receipt" },
  ];

  const columns: Column<Prescription>[] = [
    { key: "id", header: "ID", render: (r) => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "date", header: "Created", render: (r) => formatDate(r.createdAt) },
    { key: "status", header: "Status", render: (r) => <PrescriptionStatusBadge status={r.status} /> },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (r) =>
        ["approved", "partial"].includes(r.status) ? (
          <Button size="sm" disabled={acting === r._id} onClick={() => dispense(r._id)}>
            {acting === r._id ? "Dispensing…" : "Dispense"}
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">{r.status === "dispensed" ? "Dispensed" : "—"}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Pharmacy" description="Authorised prescriptions — dispense medicines and generate bills." actions={<Pill className="h-4 w-4" />} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={getIcon(s.icon)} accent={i % 2 === 0 ? "navy" : "teal"} />
        ))}
      </div>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Prescriptions to Dispense</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/app/pharmacy/prescriptions">All <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
        </div>
        <DataTable columns={columns} data={data.prescriptions.items} empty="No prescriptions ready to dispense." />
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Receipt className="h-4 w-4 text-secondary" />
          <h2 className="text-base font-semibold">Pharmacy Bills</h2>
        </div>
        {pharmacyInvoices.length === 0 ? (
          <p className="text-sm text-muted-foreground">No bills generated yet.</p>
        ) : (
          <div className="space-y-2">
            {pharmacyInvoices.map((inv) => (
              <div key={inv._id} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
                <span className="font-mono text-xs text-muted-foreground">{inv._id.slice(-6).toUpperCase()}</span>
                <span className="text-xs text-muted-foreground">{formatDate(inv.createdAt)}</span>
                <span className="font-semibold">{money(inv.totalAmount)}</span>
                <span className="text-xs text-muted-foreground">{inv.status}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
