import { useState } from "react";
import {
  Building2, Plus, Pencil, Trash2, Users, ChevronRight, Search,
} from "lucide-react";
import { toast }                    from "sonner";
import { PageHeader }               from "@/components/shared/PageHeader";
import { SectionLoader }            from "@/components/shared/SectionLoader";
import { ErrorState }               from "@/components/shared/ErrorState";
import { EmptyState }               from "@/components/shared/EmptyState";
import { Button }                   from "@/components/ui/button";
import { Input }                    from "@/components/ui/input";
import { Label }                    from "@/components/ui/label";
import { Card }                     from "@/components/ui/card";
import { Badge }                    from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useApi }          from "@/hooks/useApi";
import { staffService }    from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import type { Department, DoctorProfile } from "@/types";

interface DeptForm {
  name: string;
  description: string;
  headDoctorId: string;
}

const EMPTY: DeptForm = { name: "", description: "", headDoctorId: "" };

function nameOf(ref: { name?: string; email?: string } | string | null | undefined) {
  if (!ref) return "—";
  if (typeof ref === "string") return ref;
  return ref.name ?? ref.email ?? "—";
}

export default function Departments() {
  const [search, setSearch]           = useState("");
  const [showForm, setShowForm]       = useState(false);
  const [editing, setEditing]         = useState<Department | null>(null);
  const [form, setForm]               = useState<DeptForm>(EMPTY);
  const [saving, setSaving]           = useState(false);
  const [deleting, setDeleting]       = useState<string | null>(null);
  const [detailDept, setDetailDept]   = useState<Department | null>(null);
  const [deptStaff, setDeptStaff]     = useState<DoctorProfile[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);

  const { data, loading, error, refetch } = useApi(
    () => staffService.listDepartments(), []
  );

  // Fetch all doctors for the head-doctor dropdown
  const { data: doctorData } = useApi(
    () => staffService.list({ role: "doctor", limit: 100 }), []
  );
  const doctors = doctorData?.items ?? [];

  const f = (k: keyof DeptForm, v: string) => setForm(p => ({ ...p, [k]: v }));

  const openAdd = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({
      name: d.name,
      description: d.description ?? "",
      headDoctorId: d.headDoctorId
        ? (typeof d.headDoctorId === "object" ? d.headDoctorId._id : d.headDoctorId)
        : "",
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.name.trim()) { toast.error("Department name is required"); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description || undefined,
        headDoctorId: form.headDoctorId || undefined,
      };
      if (editing) {
        await staffService.updateDepartment(editing._id, payload);
        toast.success("Department updated");
      } else {
        await staffService.createDepartment(payload);
        toast.success(`Department "${form.name}" created`);
      }
      setShowForm(false);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Save failed")); }
    finally { setSaving(false); }
  };

  const remove = async (dept: Department) => {
    if (!confirm(`Delete "${dept.name}"? Staff in this department will be unassigned.`)) return;
    setDeleting(dept._id);
    try {
      await staffService.deleteDepartment(dept._id);
      toast.success(`"${dept.name}" deleted`);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Delete failed")); }
    finally { setDeleting(null); }
  };

  const openDetail = async (dept: Department) => {
    setDetailDept(dept);
    setLoadingStaff(true);
    try {
      const res = await staffService.getDepartmentStaff(dept._id);
      setDeptStaff(res.items);
    } catch { setDeptStaff([]); }
    finally { setLoadingStaff(false); }
  };

  const depts = (data?.items ?? []).filter(d =>
    !search || d.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description={`${depts.length} departments`}
        actions={
          <Button size="sm" className="gap-1.5" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Department
          </Button>
        }
      />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search departments…"
          value={search} onChange={e => setSearch(e.target.value)}
          className="pl-8 h-9 text-sm"
        />
      </div>

      {loading ? <SectionLoader lines={3} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       depts.length === 0 ? (
         <EmptyState
           icon={Building2}
           title="No departments yet"
           description="Create departments to organise your staff and assign doctors."
           action={<Button onClick={openAdd}><Plus className="h-4 w-4 mr-1" />Add Department</Button>}
         />
       ) : (
         <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
           {depts.map(dept => (
             <Card key={dept._id} className="p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
               <div className="flex items-start justify-between gap-2">
                 <div className="flex items-center gap-2 min-w-0">
                   <div className="shrink-0 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                     <Building2 className="h-4 w-4" />
                   </div>
                   <div className="min-w-0">
                     <p className="font-semibold truncate">{dept.name}</p>
                     {dept.description && (
                       <p className="text-xs text-muted-foreground line-clamp-1">{dept.description}</p>
                     )}
                   </div>
                 </div>
                 <div className="flex gap-1 shrink-0">
                   <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(dept)}>
                     <Pencil className="h-3.5 w-3.5" />
                   </Button>
                   <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive"
                     disabled={deleting === dept._id}
                     onClick={() => remove(dept)}>
                     <Trash2 className="h-3.5 w-3.5" />
                   </Button>
                 </div>
               </div>

               {/* Head doctor */}
               {dept.headDoctorId && (
                 <div className="text-xs text-muted-foreground">
                   <span className="font-medium">Head: </span>
                   {nameOf(dept.headDoctorId as any)}
                 </div>
               )}

               {/* View staff button */}
               <Button variant="outline" size="sm" className="mt-auto gap-1.5 w-full"
                 onClick={() => openDetail(dept)}>
                 <Users className="h-3.5 w-3.5" /> View Staff
                 <ChevronRight className="h-3.5 w-3.5 ml-auto" />
               </Button>
             </Card>
           ))}
         </div>
       )
      }

      {/* ── Add / Edit Dialog ── */}
      <Dialog open={showForm} onOpenChange={v => { if (!v) setShowForm(false); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit — ${editing.name}` : "Add Department"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Department Name <span className="text-destructive">*</span></Label>
              <Input value={form.name} onChange={e => f("name", e.target.value)}
                placeholder="e.g. Cardiology" />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input value={form.description} onChange={e => f("description", e.target.value)}
                placeholder="Short description (optional)" />
            </div>
            <div className="space-y-1">
              <Label>Head Doctor (optional)</Label>
              <Select value={form.headDoctorId} onValueChange={v => f("headDoctorId", v)}>
                <SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">— None —</SelectItem>
                  {doctors.map(doc => (
                    <SelectItem key={doc._id} value={doc._id}>
                      {doc.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button disabled={saving} onClick={save}>
              {saving ? "Saving…" : editing ? "Update" : "Create Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Dept Staff Detail Dialog ── */}
      <Dialog open={!!detailDept} onOpenChange={v => { if (!v) setDetailDept(null); }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              {detailDept?.name} — Staff
            </DialogTitle>
          </DialogHeader>
          {loadingStaff ? <SectionLoader lines={3} /> :
           deptStaff.length === 0 ? (
             <EmptyState icon={Users} title="No doctors assigned"
               description="Assign doctors to this department via the Staff page." />
           ) : (
             <div className="space-y-2">
               {deptStaff.map(dp => {
                 const user = dp.userId as { name: string; email?: string; phone?: string } | string;
                 const name = typeof user === "object" ? user.name : "—";
                 const email = typeof user === "object" ? user.email : "—";
                 return (
                   <div key={dp._id}
                     className="flex items-center gap-3 rounded-lg border bg-muted/20 px-3 py-2.5">
                     <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">
                       {name.charAt(0)}
                     </div>
                     <div className="flex-1 min-w-0">
                       <p className="text-sm font-medium">{name}</p>
                       <p className="text-xs text-muted-foreground">{email}</p>
                       {dp.specialization && (
                         <p className="text-xs text-muted-foreground">{dp.specialization}</p>
                       )}
                     </div>
                     {dp.consultationFee != null && dp.consultationFee > 0 && (
                       <span className="text-xs text-muted-foreground shrink-0">₹{dp.consultationFee}</span>
                     )}
                     <Badge variant={dp.status === "active" ? "success" : "secondary"} className="text-[10px]">
                       {dp.status ?? "active"}
                     </Badge>
                   </div>
                 );
               })}
             </div>
           )
          }
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailDept(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
