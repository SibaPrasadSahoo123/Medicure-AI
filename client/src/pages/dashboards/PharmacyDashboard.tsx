import { Link } from "react-router-dom";
import {
  ArrowRight, Boxes, Package, Pill, Receipt,
  TrendingDown, AlertTriangle, FileText, ClipboardList,
} from "lucide-react";
import { DashboardHero } from "@/components/shared/DashboardHero";
import { PageHeader } from "@/components/shared/PageHeader";
import { Stagger, StaggerItem } from "@/components/shared/motion";
import { StatCard }                from "@/components/shared/StatCard";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { StatGridLoader, SectionLoader } from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { Card }                    from "@/components/ui/card";
import { Button }                  from "@/components/ui/button";
import { PrescriptionStatusBadge, InvoiceStatusBadge } from "@/components/shared/StatusBadge";
import { useApi }                  from "@/hooks/useApi";
import { pharmacyService }         from "@/services/resources";
import { useAuth }                 from "@/context/AuthContext";
import { money, formatDate, nameOf } from "@/lib/format";
import type { Prescription, Invoice, MedicineStats, ListResponse, Medicine } from "@/types";

interface DashboardBundle {
  rxList:    ListResponse<Prescription>;
  invoices:  ListResponse<Invoice>;
  stats:     MedicineStats;
  medicines: ListResponse<Medicine>;
}

export default function PharmacyDashboard() {
  const { user } = useAuth();
  const pharmacistName = user?.name ?? "Pharmacist";
  const { data, loading, error, refetch } = useApi<DashboardBundle>(async () => {
    const [rxList, invoices, statsRes, medicines] = await Promise.all([
      pharmacyService.listPrescriptions({ limit: 10, status: "approved" }),
      pharmacyService.listInvoices({ limit: 8 }),
      pharmacyService.getInventoryStats(),
      pharmacyService.listMedicines({ limit: 5, lowStock: "true" }),
    ]);
    return { rxList, invoices, stats: statsRes.stats, medicines };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Pharmacy Dashboard" />
        <StatGridLoader />
        <SectionLoader lines={5} />
      </div>
    );
  }
  if (error || !data) {
    return <ErrorState message={error ?? "Failed to load"} onRetry={refetch} />;
  }

  const { rxList, invoices, stats, medicines } = data;

  // ── Prescription stats ──────────────────────────────────────────
  const pendingRx   = rxList.total;
  const totalSales  = invoices.items.reduce((s, i) => s + i.totalAmount, 0);

  const rxColumns: Column<Prescription>[] = [
    { key: "id",     header: "Rx ID",    render: r => <span className="font-mono text-xs">{r._id.slice(-6).toUpperCase()}</span> },
    { key: "patient",header: "Patient",  render: r => <span className="text-sm">{nameOf(r.patientId)}</span> },
    { key: "doctor", header: "Doctor",   render: r => <span className="text-xs text-muted-foreground">{nameOf(r.doctorId)}</span> },
    { key: "date",   header: "Date",     render: r => <span className="text-xs">{formatDate(r.createdAt)}</span> },
    { key: "status", header: "Status",   render: r => <PrescriptionStatusBadge status={r.status} /> },
    { key: "action", header: "",         className: "text-right",
      render: () => (
        <Button asChild size="sm" variant="outline">
          <Link to="/app/pharmacy/dispensing">Dispense</Link>
        </Button>
      ),
    },
  ];

  const invoiceColumns: Column<Invoice>[] = [
    { key: "inv",    header: "Invoice",  render: r => <span className="font-mono text-xs">{r.invoiceNumber ?? r._id.slice(-6).toUpperCase()}</span> },
    { key: "patient",header: "Patient",  render: r => <span className="text-sm">{nameOf(r.patientId)}</span> },
    { key: "date",   header: "Date",     render: r => <span className="text-xs">{formatDate(r.createdAt)}</span> },
    { key: "amount", header: "Amount",   render: r => <span className="font-semibold">{money(r.totalAmount)}</span> },
    { key: "status", header: "Status",   render: r => <InvoiceStatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-6">
      <DashboardHero
        name={pharmacistName}
        tagline="Medicine inventory, prescriptions, dispensing, and billing at a glance."
        roleBadge="Pharmacy"
        badgeIcon={Pill}
        gradientClass="from-[#166534] to-[#102A43]"
        glowColor="rgba(22,101,52,0.3)"
        actions={[
          { label: "Prescriptions", to: "/app/pharmacy/prescriptions", icon: FileText, variant: "primary" },
          { label: "Inventory", to: "/app/pharmacy/inventory", icon: Boxes, variant: "outline" },
        ]}
        stats={[
          { icon: Package,     label: "medicines",         value: String(stats.totalMedicines), accentClass: "text-green-300" },
          { icon: TrendingDown, label: "low stock",        value: String(stats.lowStockCount),  accentClass: "text-amber-300" },
          { icon: FileText,    label: "pending Rx",        value: String(pendingRx),            accentClass: "text-blue-300" },
        ]}
      />

      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Medicines",        value: String(stats.totalMedicines), icon: Package,      accent: "navy" as const },
          { label: "Available Stock (units)", value: String(stats.totalStock),    icon: Boxes,        accent: "teal" as const },
          { label: "Low Stock Items",         value: String(stats.lowStockCount), icon: TrendingDown,  accent: "navy" as const },
          { label: "Expired Medicines",       value: String(stats.expiredCount),  icon: AlertTriangle, accent: "teal" as const },
        ].map((s) => (
          <StaggerItem key={s.label}>
            <StatCard label={s.label} value={s.value} icon={s.icon} accent={s.accent} />
          </StaggerItem>
        ))}
      </Stagger>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Pending Prescriptions" value={String(pendingRx)}        icon={FileText}       accent="navy" />
        <StatCard label="Pending Invoices"       value={String(invoices.total)}   icon={Receipt}        accent="teal" />
        <StatCard label="Total Sales (session)"  value={money(totalSales)}        icon={ClipboardList}  accent="navy" />
      </div>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold">Prescriptions Awaiting Dispensing</h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/pharmacy/prescriptions">All prescriptions <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
          </Button>
        </div>
        <DataTable columns={rxColumns} data={rxList.items} empty="No prescriptions pending dispensing." />
      </Card>

      {medicines.items.length > 0 && (
        <Card className="p-5 border-amber-300/60 bg-amber-50/40 dark:bg-amber-950/20">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-amber-600" />
              <h2 className="text-base font-semibold text-amber-800 dark:text-amber-400">Low Stock Alert</h2>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/app/pharmacy/inventory?lowStock=true">View all <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
            </Button>
          </div>
          <div className="space-y-2">
            {medicines.items.map((med, _i) => (
              <div key={med._id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-white/70 dark:bg-muted/30 px-3 py-2 text-sm">
                <div>
                  <span className="font-medium">{med.name}</span>
                  {med.genericName && <span className="ml-2 text-xs text-muted-foreground">({med.genericName})</span>}
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="text-muted-foreground">{med.category ?? "—"}</span>
                  <span className="font-semibold text-amber-700">Stock: {med.stockQty} {med.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-secondary" />
            <h2 className="text-base font-semibold">Recent Invoices</h2>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/pharmacy/bills">All bills <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
          </Button>
        </div>
        <DataTable columns={invoiceColumns} data={invoices.items} empty="No invoices generated yet." />
      </Card>
    </div>
  );
}
