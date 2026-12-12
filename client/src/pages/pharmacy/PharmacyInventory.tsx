import { useState } from "react";
import {
  Package, Plus, Search, Pencil, Trash2, ArrowUpDown,
  TrendingDown, AlertTriangle, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import { Badge }                   from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label }  from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi }         from "@/hooks/useApi";
import { pharmacyService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import { money, formatDate } from "@/lib/format";
import type { Medicine } from "@/types";

type SortKey = "name" | "price" | "stock" | "expiry" | "newest";
type StockFilter = "all" | "low" | "out" | "expired";

interface MedicineFormData {
  name: string;
  brandName: string;
  genericName: string;
  category: string;
  manufacturer: string;
  unit: string;
  stockQty: number;
  lowStockThreshold: number;
  batchNumber: string;
  expiryDate: string;
  price: number;
  gstPercent: number;
  requiresPrescription: boolean;
}

const EMPTY_FORM: MedicineFormData = {
  name: "", brandName: "", genericName: "", category: "",
  manufacturer: "", unit: "tablet", stockQty: 0, lowStockThreshold: 10,
  batchNumber: "", expiryDate: "", price: 0, gstPercent: 0,
  requiresPrescription: false,
};

const CATEGORIES = ["Antibiotic", "Analgesic", "Antihypertensive", "Antidiabetic",
  "Antacid", "Antihistamine", "Antiinfective", "Cardiac", "Dermatology",
  "Gastrointestinal", "Vitamins & Supplements", "Other"];
const UNITS = ["tablet", "capsule", "ml", "mg", "syrup", "injection", "cream", "drops", "patch"];

function isLowStock(med: Medicine) {
  return med.stockQty > 0 && med.stockQty <= (med.lowStockThreshold ?? 10);
}
function isExpired(med: Medicine) {
  return !!med.expiryDate && new Date(med.expiryDate) <= new Date();
}

export default function PharmacyInventory() {
  const [search, setSearch]           = useState("");
  const [sortKey, setSortKey]         = useState<SortKey>("newest");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [catFilter, setCatFilter]     = useState("all");
  const [page, setPage]               = useState(1);
  const LIMIT = 20;

  const [showForm, setShowForm]       = useState(false);
  const [editing, setEditing]         = useState<Medicine | null>(null);
  const [form, setForm]               = useState<MedicineFormData>(EMPTY_FORM);
  const [saving, setSaving]           = useState(false);
  const [deleting, setDeleting]       = useState<string | null>(null);

  // Stock adjust dialog
  const [adjDialog, setAdjDialog]     = useState<Medicine | null>(null);
  const [adjQty, setAdjQty]           = useState<number>(0);
  const [adjReason, setAdjReason]     = useState("");
  const [adjusting, setAdjusting]     = useState(false);

  const params: Record<string, unknown> = {
    page, limit: LIMIT, sort: sortKey,
    ...(search && { search }),
    ...(catFilter !== "all" && { category: catFilter }),
    ...(stockFilter === "low"     && { lowStock: "true" }),
    ...(stockFilter === "expired" && { expired: "true" }),
  };

  const { data, loading, error, refetch } = useApi(
    () => pharmacyService.listMedicines(params), [page, search, sortKey, stockFilter, catFilter]
  );

  const openCreate = () => { setEditing(null); setForm(EMPTY_FORM); setShowForm(true); };
  const openEdit   = (med: Medicine) => {
    setEditing(med);
    setForm({
      name: med.name, brandName: med.brandName ?? "",
      genericName: med.genericName ?? "", category: med.category ?? "",
      manufacturer: med.manufacturer ?? "", unit: med.unit ?? "tablet",
      stockQty: med.stockQty, lowStockThreshold: med.lowStockThreshold ?? 10,
      batchNumber: med.batchNumber ?? "",
      expiryDate: med.expiryDate ? med.expiryDate.split("T")[0] : "",
      price: med.price, gstPercent: med.gstPercent ?? 0,
      requiresPrescription: med.requiresPrescription ?? false,
    });
    setShowForm(true);
  };

  const saveMedicine = async () => {
    if (!form.name.trim()) { toast.error("Medicine name is required"); return; }
    setSaving(true);
    try {
      const payload: Partial<Medicine> = {
        ...form,
        expiryDate: form.expiryDate || undefined,
      };
      if (editing) {
        await pharmacyService.updateMedicine(editing._id, payload);
        toast.success("Medicine updated");
      } else {
        await pharmacyService.createMedicine(payload);
        toast.success("Medicine added");
      }
      setShowForm(false);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Save failed")); }
    finally { setSaving(false); }
  };

  const deleteMed = async (med: Medicine) => {
    if (!confirm(`Delete "${med.name}"? This cannot be undone.`)) return;
    setDeleting(med._id);
    try {
      await pharmacyService.deleteMedicine(med._id);
      toast.success("Medicine deleted");
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Delete failed")); }
    finally { setDeleting(null); }
  };

  const submitAdj = async () => {
    if (!adjDialog || adjQty === 0) return;
    setAdjusting(true);
    try {
      await pharmacyService.adjustStock(adjDialog._id, adjQty, adjReason);
      toast.success(`Stock ${adjQty > 0 ? "added" : "deducted"} successfully`);
      setAdjDialog(null); setAdjQty(0); setAdjReason("");
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Stock adjustment failed")); }
    finally { setAdjusting(false); }
  };

  const medicines = (data?.items ?? []).filter(m =>
    stockFilter === "out" ? m.stockQty === 0 : true
  );

  const columns: Column<Medicine>[] = [
    {
      key: "name", header: "Medicine",
      render: m => (
        <div>
          <div className="font-medium">{m.name}</div>
          {m.genericName && <div className="text-xs text-muted-foreground">{m.genericName}</div>}
          {m.brandName   && <div className="text-xs text-muted-foreground">{m.brandName}</div>}
        </div>
      ),
    },
    { key: "cat",   header: "Category",    render: m => m.category ? <Badge variant="secondary" className="text-xs">{m.category}</Badge> : <span className="text-muted-foreground">—</span> },
    {
      key: "stock", header: "Stock",
      render: m => (
        <div className="flex flex-col gap-0.5">
          <span className={`font-semibold ${m.stockQty === 0 ? "text-red-600" : isLowStock(m) ? "text-amber-600" : "text-foreground"}`}>
            {m.stockQty} {m.unit}
          </span>
          {isLowStock(m) && <Badge variant="warning" className="text-[10px] px-1 py-0">Low</Badge>}
          {m.stockQty === 0 && <Badge variant="danger" className="text-[10px] px-1 py-0">Out</Badge>}
        </div>
      ),
    },
    {
      key: "expiry", header: "Expiry",
      render: m => m.expiryDate
        ? <span className={isExpired(m) ? "text-red-600 font-semibold" : ""}>{formatDate(m.expiryDate)}{isExpired(m) && " ⚠"}</span>
        : <span className="text-muted-foreground">—</span>,
    },
    { key: "batch", header: "Batch",   render: m => <span className="font-mono text-xs">{m.batchNumber ?? "—"}</span> },
    {
      key: "price", header: "Price",
      render: m => (
        <div>
          <div className="font-medium">{money(m.price)}</div>
          {m.gstPercent > 0 && <div className="text-xs text-muted-foreground">GST {m.gstPercent}%</div>}
        </div>
      ),
    },
    { key: "rx",   header: "Rx Req.",  render: m => m.requiresPrescription ? <Badge variant="warning" className="text-xs">Yes</Badge> : <span className="text-xs text-muted-foreground">No</span> },
    {
      key: "actions", header: "", className: "text-right",
      render: m => (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setAdjDialog(m); setAdjQty(0); setAdjReason(""); }}
            title="Adjust stock"><RefreshCw className="h-3.5 w-3.5" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(m)} title="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" disabled={deleting === m._id}
            onClick={() => deleteMed(m)} title="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medicine Inventory"
        description={`${data?.total ?? 0} medicines`}
        actions={
          <Button onClick={openCreate} size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" /> Add Medicine
          </Button>
        }
      />

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search name, generic, brand…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="pl-8 h-9 text-sm"
          />
        </div>

        {/* Category */}
        <Select value={catFilter} onValueChange={v => { setCatFilter(v); setPage(1); }}>
          <SelectTrigger className="h-9 w-[160px] text-xs"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>

        {/* Stock filter */}
        {(["all", "low", "out", "expired"] as StockFilter[]).map(f => (
          <Button key={f} size="sm" variant={stockFilter === f ? "default" : "outline"}
            onClick={() => { setStockFilter(f); setPage(1); }}
            className="text-xs capitalize h-9 gap-1">
            {f === "low" && <TrendingDown className="h-3 w-3" />}
            {f === "expired" && <AlertTriangle className="h-3 w-3" />}
            {f === "all" ? "All Stock" : f === "low" ? "Low Stock" : f === "out" ? "Out of Stock" : "Expired"}
          </Button>
        ))}

        {/* Sort */}
        <Select value={sortKey} onValueChange={v => { setSortKey(v as SortKey); setPage(1); }}>
          <SelectTrigger className="h-9 w-[140px] text-xs gap-1">
            <ArrowUpDown className="h-3 w-3" /><SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="newest">Newest</SelectItem>
            <SelectItem value="name">Name A–Z</SelectItem>
            <SelectItem value="price">Price</SelectItem>
            <SelectItem value="stock">Stock Qty</SelectItem>
            <SelectItem value="expiry">Expiry Date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading  ? <SectionLoader lines={5} /> :
       error     ? <ErrorState message={error} onRetry={refetch} /> :
       medicines.length === 0
         ? <EmptyState icon={Package} title="No medicines found" description="Add your first medicine or adjust the filters." />
         : <DataTable columns={columns} data={medicines} empty="No medicines." />
      }

      {/* Pagination */}
      {!loading && !error && (data?.pages ?? 0) > 1 && (
        <div className="flex justify-center gap-2">
          <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span className="flex items-center px-2 text-sm text-muted-foreground">Page {page} of {data?.pages}</span>
          <Button size="sm" variant="outline" disabled={page >= (data?.pages ?? 1)} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Medicine" : "Add Medicine"}</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2 space-y-1">
              <Label>Medicine Name <span className="text-destructive">*</span></Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Paracetamol 500mg" />
            </div>
            <div className="space-y-1">
              <Label>Brand Name</Label>
              <Input value={form.brandName} onChange={e => setForm(f => ({ ...f, brandName: e.target.value }))} placeholder="e.g. Crocin" />
            </div>
            <div className="space-y-1">
              <Label>Generic Name</Label>
              <Input value={form.genericName} onChange={e => setForm(f => ({ ...f, genericName: e.target.value }))} placeholder="e.g. Paracetamol" />
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Unit</Label>
              <Select value={form.unit} onValueChange={v => setForm(f => ({ ...f, unit: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Manufacturer</Label>
              <Input value={form.manufacturer} onChange={e => setForm(f => ({ ...f, manufacturer: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Batch Number</Label>
              <Input value={form.batchNumber} onChange={e => setForm(f => ({ ...f, batchNumber: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Expiry Date</Label>
              <Input type="date" value={form.expiryDate} onChange={e => setForm(f => ({ ...f, expiryDate: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Stock Quantity</Label>
              <Input type="number" min={0} value={form.stockQty} onChange={e => setForm(f => ({ ...f, stockQty: +e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Low Stock Threshold</Label>
              <Input type="number" min={0} value={form.lowStockThreshold} onChange={e => setForm(f => ({ ...f, lowStockThreshold: +e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Price (₹ per unit)</Label>
              <Input type="number" min={0} step="0.01" value={form.price} onChange={e => setForm(f => ({ ...f, price: +e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>GST %</Label>
              <Input type="number" min={0} max={100} value={form.gstPercent} onChange={e => setForm(f => ({ ...f, gstPercent: +e.target.value }))} />
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                type="checkbox" id="rxReq"
                checked={form.requiresPrescription}
                onChange={e => setForm(f => ({ ...f, requiresPrescription: e.target.checked }))}
                className="h-4 w-4"
              />
              <Label htmlFor="rxReq">Requires Prescription</Label>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={saveMedicine} disabled={saving}>
              {saving ? "Saving…" : editing ? "Update Medicine" : "Add Medicine"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stock Adjust Dialog */}
      <Dialog open={!!adjDialog} onOpenChange={v => { if (!v) setAdjDialog(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Stock — {adjDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Current stock: <span className="font-semibold">{adjDialog?.stockQty} {adjDialog?.unit}</span>
            </p>
            <div className="space-y-1">
              <Label>Adjustment (+ add / − deduct)</Label>
              <Input type="number" value={adjQty} onChange={e => setAdjQty(+e.target.value)}
                placeholder="e.g. 100 or -10" />
            </div>
            <div className="space-y-1">
              <Label>Reason (optional)</Label>
              <Input value={adjReason} onChange={e => setAdjReason(e.target.value)}
                placeholder="e.g. Received new batch" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjDialog(null)}>Cancel</Button>
            <Button onClick={submitAdj} disabled={adjusting || adjQty === 0}>
              {adjusting ? "Saving…" : "Apply Adjustment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
