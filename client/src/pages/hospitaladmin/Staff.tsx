import { useState } from "react";
import {
  UserPlus, Pencil, PowerOff, Power, KeyRound,
  Search, Stethoscope, Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader }              from "@/components/shared/PageHeader";
import { SectionLoader }           from "@/components/shared/SectionLoader";
import { ErrorState }              from "@/components/shared/ErrorState";
import { EmptyState }              from "@/components/shared/EmptyState";
import { DataTable, type Column }  from "@/components/shared/DataTable";
import { Button }                  from "@/components/ui/button";
import { Input }                   from "@/components/ui/input";
import { Label }                   from "@/components/ui/label";
import { Badge }                   from "@/components/ui/badge";
import { Card }                    from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useApi }         from "@/hooks/useApi";
import { staffService }   from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import type { StaffMember, Department, StaffRole } from "@/types";

// ── constants ────────────────────────────────────────────────────────
const ROLE_OPTIONS: { value: StaffRole; label: string }[] = [
  { value: "doctor",      label: "Doctor"      },
  { value: "nurse",       label: "Nurse"       },
  { value: "laboratory_staff", label: "Lab Staff" },
  { value: "pharmacist",  label: "Pharmacist"  },
];

const ROLE_LABELS: Record<StaffRole, string> = {
  doctor: "Doctor", nurse: "Nurse", laboratory_staff: "Lab Staff", pharmacist: "Pharmacist",
};

const CONSULT_MODES = ["in-person", "video", "both"] as const;

interface FormState {
  name: string; email: string; phone: string; password: string;
  role: StaffRole; departmentId: string;
  // doctor
  specialization: string; qualifications: string;
  experienceYears: number | ""; consultationFee: number | "";
  consultMode: "in-person" | "video" | "both"; bio: string;
}

const EMPTY_FORM: FormState = {
  name: "", email: "", phone: "", password: "", role: "doctor",
  departmentId: "", specialization: "", qualifications: "",
  experienceYears: "", consultationFee: "", consultMode: "in-person", bio: "",
};

type RoleFilter = "all" | StaffRole;
type StatusFilter = "all" | "active" | "inactive";

function roleBadge(role: StaffRole) {
  const colors: Record<StaffRole, string> = {
    doctor: "bg-blue-100 text-blue-800",
    nurse: "bg-purple-100 text-purple-800",
    laboratory_staff: "bg-amber-100 text-amber-800",
    pharmacist: "bg-teal-100 text-teal-800",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${colors[role]}`}>
      {ROLE_LABELS[role]}
    </span>
  );
}

export default function Staff() {
  const [search, setSearch]           = useState("");
  const [roleFilter, setRoleFilter]   = useState<RoleFilter>("all");
  const [statusFilter, setStatus]     = useState<StatusFilter>("all");

  const [showForm, setShowForm]       = useState(false);
  const [editing, setEditing]         = useState<StaffMember | null>(null);
  const [form, setForm]               = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving]           = useState(false);

  const [resetDialog, setResetDialog] = useState<StaffMember | null>(null);
  const [newPwd, setNewPwd]           = useState("");
  const [resetting, setResetting]     = useState(false);

  const [toggling, setToggling]       = useState<string | null>(null);
  const [addDeptDialog, setAddDept]   = useState(false);
  const [deptName, setDeptName]       = useState("");
  const [savingDept, setSavingDept]   = useState(false);

  // ── data fetching ──────────────────────────────────────────────────
  const params: Record<string, unknown> = {
    limit: 100,
    ...(roleFilter !== "all" && { role: roleFilter }),
    ...(statusFilter !== "all" && { status: statusFilter }),
    ...(search && { search }),
  };
  const { data, loading, error, refetch } = useApi(
    () => staffService.list(params), [roleFilter, statusFilter, search]
  );

  const { data: deptData, refetch: refetchDepts } = useApi(
    () => staffService.listDepartments(), []
  );
  const departments: Department[] = deptData?.items ?? [];

  // ── form helpers ───────────────────────────────────────────────────
  const f = (k: keyof FormState, v: unknown) =>
    setForm(prev => ({ ...prev, [k]: v }));

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (s: StaffMember) => {
    const dp = s.doctorProfile;
    setEditing(s);
    setForm({
      name: s.name, email: s.email, phone: s.phone ?? "",
      password: "", role: s.role,
      departmentId: (typeof dp?.departmentId === "object" ? dp?.departmentId?._id : dp?.departmentId) ?? "",
      specialization: dp?.specialization ?? "",
      qualifications: dp?.qualifications ?? "",
      experienceYears: dp?.experienceYears ?? "",
      consultationFee: dp?.consultationFee ?? "",
      consultMode: dp?.consultMode ?? "in-person",
      bio: dp?.bio ?? "",
    });
    setShowForm(true);
  };

  const saveStaff = async () => {
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    if (!form.email.trim()) { toast.error("Email is required"); return; }
    if (!editing && !form.password.trim()) { toast.error("Password is required for new staff"); return; }
    setSaving(true);
    try {
      const payload: Partial<StaffMember> = {
        name: form.name, email: form.email, phone: form.phone || undefined,
        role: form.role, departmentId: form.departmentId || undefined,
        specialization: form.specialization || undefined,
        qualifications: form.qualifications || undefined,
        experienceYears: form.experienceYears !== "" ? Number(form.experienceYears) : undefined,
        consultationFee: form.consultationFee !== "" ? Number(form.consultationFee) : undefined,
        consultMode: form.consultMode,
        bio: form.bio || undefined,
        password: form.password || undefined,
      };
      if (editing) {
        await staffService.update(editing._id, payload);
        toast.success(`${form.name} updated`);
      } else {
        await staffService.add(payload);
        toast.success(`${form.name} added as ${ROLE_LABELS[form.role]}`);
      }
      setShowForm(false);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Save failed")); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (s: StaffMember) => {
    const next = s.status === "active" ? "inactive" : "active";
    setToggling(s._id);
    try {
      await staffService.setStatus(s._id, next);
      toast.success(`${s.name} ${next === "inactive" ? "deactivated" : "reactivated"}`);
      refetch();
    } catch (e) { toast.error(apiErrorMessage(e, "Status change failed")); }
    finally { setToggling(null); }
  };

  const submitReset = async () => {
    if (!resetDialog || newPwd.length < 6) {
      toast.error("Password must be at least 6 characters"); return;
    }
    setResetting(true);
    try {
      await staffService.resetPassword(resetDialog._id, newPwd);
      toast.success("Password reset successfully");
      setResetDialog(null); setNewPwd("");
    } catch (e) { toast.error(apiErrorMessage(e, "Reset failed")); }
    finally { setResetting(false); }
  };

  const submitDept = async () => {
    if (!deptName.trim()) { toast.error("Department name required"); return; }
    setSavingDept(true);
    try {
      await staffService.createDepartment({ name: deptName });
      toast.success(`Department "${deptName}" created`);
      setDeptName(""); setAddDept(false);
      refetchDepts();
    } catch (e) { toast.error(apiErrorMessage(e, "Failed")); }
    finally { setSavingDept(false); }
  };

  // ── derived stats ──────────────────────────────────────────────────
  const all = data?.items ?? [];
  const roleCounts: Record<string, number> = {};
  all.forEach(s => { roleCounts[s.role] = (roleCounts[s.role] ?? 0) + 1; });

  // ── columns ───────────────────────────────────────────────────────
  const columns: Column<StaffMember>[] = [
    {
      key: "name", header: "Name",
      render: s => (
        <div>
          <div className="font-medium">{s.name}</div>
          <div className="text-xs text-muted-foreground">{s.email}</div>
          {s.phone && <div className="text-xs text-muted-foreground">{s.phone}</div>}
        </div>
      ),
    },
    { key: "role", header: "Role", render: s => roleBadge(s.role) },
    {
      key: "dept", header: "Dept / Specialization",
      render: s => {
        const dp = s.doctorProfile;
        if (!dp) return <span className="text-muted-foreground text-xs">—</span>;
        const dept = typeof dp.departmentId === "object" ? dp.departmentId?.name : null;
        return (
          <div className="text-xs">
            {dept && <div className="font-medium">{dept}</div>}
            {dp.specialization && <div className="text-muted-foreground">{dp.specialization}</div>}
            {dp.consultationFee != null && dp.consultationFee > 0 && (
              <div className="text-muted-foreground">Fee: ₹{dp.consultationFee}</div>
            )}
          </div>
        );
      },
    },
    {
      key: "status", header: "Status",
      render: s => (
        <Badge variant={s.status === "active" ? "success" : "secondary"} className="capitalize">
          {s.status}
        </Badge>
      ),
    },
    {
      key: "actions", header: "", className: "text-right",
      render: s => (
        <div className="flex justify-end gap-1">
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Edit"
            onClick={() => openEdit(s)}>
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Reset password"
            onClick={() => { setResetDialog(s); setNewPwd(""); }}>
            <KeyRound className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="icon" variant="ghost"
            className={`h-7 w-7 ${s.status === "active" ? "text-destructive" : "text-emerald-600"}`}
            title={s.status === "active" ? "Deactivate" : "Reactivate"}
            disabled={toggling === s._id}
            onClick={() => toggleStatus(s)}>
            {s.status === "active" ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Management"
        description={`${data?.total ?? 0} staff members`}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setAddDept(true)}>
              + Department
            </Button>
            <Button size="sm" className="gap-1.5" onClick={openAdd}>
              <UserPlus className="h-4 w-4" /> Add Staff
            </Button>
          </div>
        }
      />

      {/* Role summary cards */}
      <div className="grid gap-3 sm:grid-cols-4">
        {ROLE_OPTIONS.map(r => (
          <Card key={r.value}
            className={`cursor-pointer p-4 transition-all hover:shadow-md ${roleFilter === r.value ? "ring-2 ring-primary" : ""}`}
            onClick={() => setRoleFilter(prev => prev === r.value ? "all" : r.value)}>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{r.label}</p>
            <p className="text-2xl font-bold mt-1">{roleCounts[r.value] ?? 0}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search name or email…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm" />
        </div>

        <Select value={roleFilter} onValueChange={v => setRoleFilter(v as RoleFilter)}>
          <SelectTrigger className="h-9 w-[140px] text-xs"><SelectValue placeholder="All roles" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            {ROLE_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>

        {(["all", "active", "inactive"] as StatusFilter[]).map(s => (
          <Button key={s} size="sm" variant={statusFilter === s ? "default" : "outline"}
            className="h-9 text-xs capitalize"
            onClick={() => setStatus(s)}>
            {s === "all" ? "All Status" : s}
          </Button>
        ))}
      </div>

      {loading ? <SectionLoader lines={4} /> :
       error   ? <ErrorState message={error} onRetry={refetch} /> :
       all.length === 0
         ? <EmptyState icon={Users} title="No staff found"
             description="Click 'Add Staff' to add your first team member."
             action={<Button onClick={openAdd}><UserPlus className="h-4 w-4 mr-1" /> Add Staff</Button>} />
         : <DataTable columns={columns} data={all} empty="No staff." />
      }

      {/* ── Add / Edit Dialog ── */}
      <Dialog open={showForm} onOpenChange={v => { if (!v) setShowForm(false); }}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit — ${editing.name}` : "Add Staff Member"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Basic info */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2 space-y-1">
                <Label>Full Name <span className="text-destructive">*</span></Label>
                <Input value={form.name} onChange={e => f("name", e.target.value)} placeholder="Dr. Ravi Kumar" />
              </div>
              <div className="space-y-1">
                <Label>Email <span className="text-destructive">*</span></Label>
                <Input type="email" value={form.email}
                  onChange={e => f("email", e.target.value)} placeholder="staff@hospital.in"
                  disabled={!!editing} />
                {editing && <p className="text-xs text-muted-foreground">Email cannot be changed.</p>}
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={e => f("phone", e.target.value)} placeholder="+91 98765 43210" />
              </div>

              {/* Role — only on add */}
              {!editing && (
                <div className="space-y-1">
                  <Label>Role <span className="text-destructive">*</span></Label>
                  <Select value={form.role} onValueChange={v => f("role", v as StaffRole)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map(r => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Password — only on add */}
              {!editing && (
                <div className="space-y-1">
                  <Label>Password <span className="text-destructive">*</span></Label>
                  <Input type="password" value={form.password}
                    onChange={e => f("password", e.target.value)} placeholder="Min. 6 characters" />
                </div>
              )}
            </div>

            {/* Doctor-specific fields */}
            {(editing?.role ?? form.role) === "doctor" && (
              <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                  <Stethoscope className="h-3.5 w-3.5" /> Doctor Profile
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Department</Label>
                    <div className="flex gap-2">
                      <Select value={form.departmentId} onValueChange={v => f("departmentId", v)}>
                        <SelectTrigger><SelectValue placeholder="Select dept." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">— None —</SelectItem>
                          {departments.map(d => <SelectItem key={d._id} value={d._id}>{d.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Consult Mode</Label>
                    <Select value={form.consultMode} onValueChange={v => f("consultMode", v as typeof form.consultMode)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CONSULT_MODES.map(m => <SelectItem key={m} value={m} className="capitalize">{m}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Specialization</Label>
                    <Input value={form.specialization} onChange={e => f("specialization", e.target.value)}
                      placeholder="e.g. Cardiology" />
                  </div>
                  <div className="space-y-1">
                    <Label>Qualifications</Label>
                    <Input value={form.qualifications} onChange={e => f("qualifications", e.target.value)}
                      placeholder="e.g. MBBS, MD" />
                  </div>
                  <div className="space-y-1">
                    <Label>Experience (years)</Label>
                    <Input type="number" min={0} value={form.experienceYears}
                      onChange={e => f("experienceYears", e.target.value === "" ? "" : Number(e.target.value))} />
                  </div>
                  <div className="space-y-1">
                    <Label>Consultation Fee (₹)</Label>
                    <Input type="number" min={0} value={form.consultationFee}
                      onChange={e => f("consultationFee", e.target.value === "" ? "" : Number(e.target.value))} />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <Label>Bio / Notes</Label>
                    <Input value={form.bio} onChange={e => f("bio", e.target.value)}
                      placeholder="Short professional bio…" />
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={saveStaff} disabled={saving}>
              {saving ? "Saving…" : editing ? "Update Staff" : "Add Staff"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Reset Password Dialog ── */}
      <Dialog open={!!resetDialog} onOpenChange={v => { if (!v) setResetDialog(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset Password — {resetDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Enter a new password for this staff member. They will need to use this to log in.
            </p>
            <div className="space-y-1">
              <Label>New Password</Label>
              <Input type="password" value={newPwd}
                onChange={e => setNewPwd(e.target.value)} placeholder="Min. 6 characters" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetDialog(null)}>Cancel</Button>
            <Button disabled={newPwd.length < 6 || resetting} onClick={submitReset}>
              {resetting ? "Resetting…" : "Reset Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add Department Dialog ── */}
      <Dialog open={addDeptDialog} onOpenChange={v => { if (!v) setAddDept(false); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Department</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Department Name <span className="text-destructive">*</span></Label>
              <Input value={deptName} onChange={e => setDeptName(e.target.value)}
                placeholder="e.g. Cardiology, Orthopaedics…" />
            </div>
            {departments.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Existing departments:</p>
                <div className="flex flex-wrap gap-1">
                  {departments.map(d => (
                    <span key={d._id} className="rounded-full bg-muted px-2 py-0.5 text-xs">{d.name}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDept(false)}>Cancel</Button>
            <Button disabled={!deptName.trim() || savingDept} onClick={submitDept}>
              {savingDept ? "Saving…" : "Create Department"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
