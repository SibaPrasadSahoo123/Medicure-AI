/**
 * Medicure AI — Premium Profile Settings
 * ========================================
 * Works for all 7 roles: patient, doctor, nurse, laboratory_staff,
 * pharmacist, hospital_admin, caregiver.
 *
 * Profile picture lifecycle:
 *   upload → preview/crop → save → Firebase Storage → Express /auth/me → MongoDB
 *   remove → delete from Storage → clear URL in MongoDB
 *
 * Global avatar synchronisation: `updateProfile()` from AuthContext writes
 * the returned User back into localStorage + React state, so Topbar and Sidebar
 * re-render immediately without a full page refresh.
 */
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  BadgeCheck, Building2, Camera, CheckCircle2, HeartHandshake, HeartPulse,
  Info, Loader2, Mail, Pencil, Phone, Pill, Shield, Stethoscope, Trash2,
  Upload, User as UserIcon, Users, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { FadeIn, Stagger, StaggerItem } from "@/components/shared/motion";
import { useAuth } from "@/context/AuthContext";
import { apiErrorMessage } from "@/services/api";
import {
  uploadAvatar, removeAvatar, validateAvatarFile,
  AVATAR_ACCEPT, AVATAR_MAX_BYTES, type UploadProgress,
} from "@/services/avatarService";
import { ROLE_LABELS } from "@/data/demo";
import type { Role } from "@/types";

// ─── Role metadata ────────────────────────────────────────────────────────────

const ROLE_META: Record<Role, { icon: React.ElementType; color: string; badgeClass: string }> = {
  patient:          { icon: UserIcon,    color: "bg-[#1769AA]/10 text-[#1769AA]", badgeClass: "bg-[#1769AA]/10 text-[#1769AA]" },
  doctor:           { icon: Stethoscope, color: "bg-[#16B8A6]/10 text-[#0E8276]", badgeClass: "bg-[#16B8A6]/10 text-[#0E8276]" },
  nurse:            { icon: HeartPulse,  color: "bg-pink-500/10 text-pink-700",   badgeClass: "bg-pink-100 text-pink-700" },
  laboratory_staff: { icon: BadgeCheck,  color: "bg-cyan-500/10 text-cyan-700",   badgeClass: "bg-cyan-100 text-cyan-700" },
  pharmacist:       { icon: Pill,        color: "bg-green-500/10 text-green-700", badgeClass: "bg-green-100 text-green-700" },
  hospital_admin:   { icon: Building2,   color: "bg-orange-500/10 text-orange-700", badgeClass: "bg-orange-100 text-orange-700" },
  caregiver:        { icon: HeartHandshake, color: "bg-purple-500/10 text-purple-700", badgeClass: "bg-purple-100 text-purple-700" },
  super_admin:      { icon: Shield,      color: "bg-primary/10 text-primary",     badgeClass: "bg-primary/10 text-primary" },
};

// ─── Personal-info form schema ────────────────────────────────────────────────

const profileSchema = z.object({
  name:  z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().min(7, "Enter a valid phone number").or(z.literal("")),
});
type ProfileForm = z.infer<typeof profileSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase();
}

/**
 * Client-side circular crop using an offscreen canvas.
 * Resizes to 400×400 and returns a Blob ready for Firebase Storage.
 */
async function cropToCircle(src: string, zoom: number): Promise<Blob> {
  const SIZE = 400;
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const el = new Image();
    el.onload = () => res(el);
    el.onerror = rej;
    el.src = src;
  });

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;

  ctx.beginPath();
  ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const minDim = Math.min(img.width, img.height);
  const scaledDim = minDim * zoom;
  const sx = (img.width  - scaledDim) / 2;
  const sy = (img.height - scaledDim) / 2;
  ctx.drawImage(img, sx, sy, scaledDim, scaledDim, 0, 0, SIZE, SIZE);

  return new Promise<Blob>((res, rej) => {
    canvas.toBlob(b => (b ? res(b) : rej(new Error("Canvas export failed"))), "image/jpeg", 0.9);
  });
}

// ─── Avatar section ───────────────────────────────────────────────────────────

function UploadProgressBar({ progress }: { progress: UploadProgress }) {
  return (
    <div className="mt-3 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#64748B]">
          {progress.state === "success" ? "Uploaded!" : "Uploading…"}
        </span>
        <span className="font-semibold text-[#1769AA]">{progress.percent}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-[#1769AA] to-[#16B8A6]"
          initial={{ width: "0%" }}
          animate={{ width: `${progress.percent}%` }}
          transition={{ duration: 0.25 }}
        />
      </div>
    </div>
  );
}

function AvatarUploader({
  currentUrl, currentPublicId, name,
  onSaved, onRemoved,
}: {
  currentUrl?: string;
  currentPublicId?: string;
  name: string;
  onSaved: (user: import("@/types").User) => void;
  onRemoved: (user: import("@/types").User) => void;
}) {
  const reduced = useReducedMotion();
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewSrc, setPreviewSrc]   = useState<string | null>(null);
  const [rawFile, setRawFile]         = useState<File | null>(null);
  const [zoom, setZoom]               = useState(1);
  const [cropOpen, setCropOpen]       = useState(false);
  const [progress, setProgress]       = useState<UploadProgress | null>(null);
  const [removing, setRemoving]       = useState(false);

  const pickFile = () => fileRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateAvatarFile(file);
    if (err) { toast.error(err); return; }
    const url = URL.createObjectURL(file);
    setPreviewSrc(url);
    setRawFile(file);
    setZoom(1);
    setCropOpen(true);
    // reset file input so the same file can be re-selected
    e.target.value = "";
  };

  const cancelCrop = () => {
    if (previewSrc) URL.revokeObjectURL(previewSrc);
    setPreviewSrc(null); setRawFile(null); setZoom(1); setCropOpen(false);
  };

  const confirmAndUpload = async () => {
    if (!previewSrc) return;
    setCropOpen(false);
    setProgress({ percent: 0, state: "running" });
    try {
      const blob = await cropToCircle(previewSrc, zoom);
      const ext  = rawFile?.type === "image/webp" ? "webp" : "jpg";
      const file = new File([blob], `avatar.${ext}`, { type: rawFile?.type ?? "image/jpeg" });
      const user = await uploadAvatar(file, (p) => setProgress(p));
      toast.success("Profile picture updated!");
      if (previewSrc) URL.revokeObjectURL(previewSrc);
      setPreviewSrc(null); setRawFile(null);
      onSaved(user);
    } catch (e) {
      toast.error(apiErrorMessage(e, "Upload failed — please retry."));
      setProgress({ percent: 0, state: "error" });
    } finally {
      setTimeout(() => setProgress(null), 2000);
    }
  };

  const handleRemove = async () => {
    if (!currentUrl) return;
    setRemoving(true);
    try {
      // Pass the Cloudinary public_id so the server can destroy the asset.
      const user = await removeAvatar(currentPublicId);
      toast.success("Profile picture removed.");
      onRemoved(user);
    } catch (e) {
      toast.error(apiErrorMessage(e, "Could not remove profile picture. Please retry."));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        className="sr-only"
        accept={AVATAR_ACCEPT.join(",")}
        onChange={handleFileChange}
        aria-label="Upload profile picture"
      />

      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <Avatar className="h-28 w-28 ring-4 ring-white shadow-xl">
            {currentUrl && <AvatarImage src={currentUrl} alt={name} className="object-cover" />}
            <AvatarFallback className="bg-gradient-to-br from-[#1769AA] to-[#16B8A6] text-white text-3xl font-bold">
              {initials(name)}
            </AvatarFallback>
          </Avatar>
          <button
            type="button"
            onClick={pickFile}
            className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#1769AA] text-white shadow-md transition-all hover:bg-[#16B8A6] active:scale-95"
            aria-label="Change profile picture"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" variant="outline" onClick={pickFile} className="gap-1.5 border-[#D9E6F2] text-[#1769AA] hover:bg-[#EAF3FA]">
            <Upload className="h-3.5 w-3.5" /> Change photo
          </Button>
          {currentUrl && (
            <Button
              size="sm" variant="outline"
              onClick={handleRemove}
              disabled={removing}
              className="gap-1.5 border-red-200 text-red-500 hover:bg-red-50 hover:border-red-300"
            >
              {removing
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Trash2 className="h-3.5 w-3.5" />}
              Remove
            </Button>
          )}
        </div>

        <p className="text-center text-[11px] text-[#64748B]">
          JPG, PNG or WebP · Max 5 MB · Square images work best
        </p>

        {progress && <UploadProgressBar progress={progress} />}
      </div>

      {/* Crop dialog */}
      <Dialog open={cropOpen} onOpenChange={(v) => { if (!v) cancelCrop(); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust your photo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {previewSrc && (
              <div className="relative mx-auto h-56 w-56 overflow-hidden rounded-full border-4 border-[#D9E6F2] bg-[#F4F7FB]">
                <img
                  src={previewSrc}
                  alt="Preview"
                  className="h-full w-full object-cover"
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "center",
                    transition: reduced ? "none" : "transform 0.15s ease",
                  }}
                />
              </div>
            )}
            <div className="flex items-center gap-3">
              <ZoomOut className="h-4 w-4 shrink-0 text-[#64748B]" />
              <input
                type="range" min={1} max={2.5} step={0.05}
                value={zoom}
                onChange={e => setZoom(Number(e.target.value))}
                className="flex-1 accent-[#1769AA]"
                aria-label="Zoom"
              />
              <ZoomIn className="h-4 w-4 shrink-0 text-[#64748B]" />
            </div>
            <p className="text-center text-xs text-[#64748B]">Drag the slider to zoom in or out</p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={cancelCrop}>
              <X className="h-4 w-4" /> Cancel
            </Button>
            <Button onClick={confirmAndUpload} className="bg-gradient-to-r from-[#1769AA] to-[#16B8A6] text-white">
              <CheckCircle2 className="h-4 w-4" /> Save photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ─── Role-specific extra info ─────────────────────────────────────────────────

function RoleExtraInfo() {
  const { user } = useAuth();
  if (!user) return null;
  const rows: { label: string; value: string }[] = [];

  if (user.hospitalName) rows.push({ label: "Hospital", value: user.hospitalName });
  if (user.department)   rows.push({ label: "Department", value: user.department });

  if (rows.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#D9E6F2] bg-[#F4F7FB] p-4">
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
        Organisation
      </p>
      <div className="space-y-1.5">
        {rows.map(r => (
          <div key={r.label} className="flex items-center justify-between text-sm">
            <span className="text-[#64748B]">{r.label}</span>
            <span className="font-medium text-[#142D4E]">{r.value}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-[#64748B]">
        <Info className="mt-0.5 h-3 w-3 shrink-0" />
        Hospital and department assignments are managed by your administrator.
      </p>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Profile() {
  const { user, updateProfile, syncUser } = useAuth();
  const [editing, setEditing] = useState(false);

  if (!user) return null;

  const meta   = ROLE_META[user.role] ?? ROLE_META.patient;
  const RoleIcon = meta.icon;

  const defaults: ProfileForm = {
    name:  user.name,
    phone: user.phone ?? "",
  };

  const { register, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } =
    useForm<ProfileForm>({
      resolver: zodResolver(profileSchema),
      defaultValues: defaults,
    });

  const onSubmit = async (form: ProfileForm) => {
    try {
      await updateProfile({ name: form.name, phone: form.phone });
      reset({ ...form });
      setEditing(false);
    } catch (e) {
      toast.error(apiErrorMessage(e, "Failed to update profile"));
    }
  };

  const handleAvatarSaved = useCallback((updatedUser: import("@/types").User) => {
    // uploadAvatar already called PUT /auth/me and returned the saved User.
    // We just need to push it into React state + localStorage — no second API call.
    syncUser(updatedUser);
  }, [syncUser]);

  const handleAvatarRemoved = useCallback((updatedUser: import("@/types").User) => {
    syncUser(updatedUser);
  }, [syncUser]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Profile Settings"
        description="Manage your personal information and profile picture."
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* ── Left profile card ─────────────────────────────────────────── */}
        <FadeIn className="space-y-4">
          {/* Avatar card */}
          <Card className="overflow-hidden p-0">
            {/* gradient header band */}
            <div className="h-20 bg-gradient-to-r from-[#102A43] via-[#1769AA] to-[#16B8A6]" />
            <div className="-mt-14 px-6 pb-6">
              <AvatarUploader
                currentUrl={user.avatar}
                currentPublicId={user.avatarPublicId}
                name={user.name}
                onSaved={handleAvatarSaved}
                onRemoved={handleAvatarRemoved}
              />
              <div className="mt-5 text-center">
                <h2 className="text-lg font-bold text-[#102A43]">{user.name}</h2>
                <p className="mt-0.5 text-sm text-[#64748B]">{user.email}</p>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}>
                    <RoleIcon className="h-3.5 w-3.5" />
                    {ROLE_LABELS[user.role] ?? user.role}
                  </span>
                  {user.status === "active" && (
                    <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-200">
                      Active
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Organisation card */}
          <RoleExtraInfo />

          {/* Account info card */}
          <Card className="p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">Account</p>
            {[
              { icon: Mail,   label: "Email",  value: user.email },
              { icon: Shield, label: "Role",   value: ROLE_LABELS[user.role] ?? user.role },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-3 text-sm">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F7FB]">
                  <item.icon className="h-3.5 w-3.5 text-[#64748B]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#64748B]">{item.label}</p>
                  <p className="truncate font-medium text-[#142D4E]">{item.value}</p>
                </div>
              </div>
            ))}
            <p className="flex items-start gap-1.5 text-[11px] text-[#64748B]">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              Email is managed by Firebase Authentication and cannot be changed here.
            </p>
          </Card>
        </FadeIn>

        {/* ── Right settings panel ──────────────────────────────────────── */}
        <Stagger className="space-y-5">
          {/* Personal Information */}
          <StaggerItem>
            <Card className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#102A43]">Personal Information</h2>
                  <p className="text-xs text-[#64748B]">Update your name and contact details.</p>
                </div>
                {!editing && (
                  <Button
                    size="sm" variant="outline"
                    onClick={() => setEditing(true)}
                    className="gap-1.5 border-[#D9E6F2] text-[#1769AA] hover:bg-[#EAF3FA]"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                )}
              </div>
              <Separator className="mb-5 bg-[#E2E8F0]" />

              <AnimatePresence mode="wait">
                {editing ? (
                  <motion.form
                    key="edit"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleSubmit(onSubmit)}
                    className="space-y-4"
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="name" className="text-sm font-semibold text-[#142D4E]">
                          Full name
                        </Label>
                        <div className="relative">
                          <UserIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <Input id="name" className="h-10 pl-10" {...register("name")} />
                        </div>
                        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="phone" className="text-sm font-semibold text-[#142D4E]">
                          Phone number
                        </Label>
                        <div className="relative">
                          <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                          <Input id="phone" className="h-10 pl-10" placeholder="+91 98765 43210" {...register("phone")} />
                        </div>
                        {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button" variant="outline"
                        onClick={() => { reset(defaults); setEditing(false); }}
                        className="border-[#D9E6F2]"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={!isDirty || isSubmitting}
                        className="bg-gradient-to-r from-[#1769AA] to-[#16B8A6] text-white"
                      >
                        {isSubmitting ? (
                          <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>
                        ) : (
                          <><CheckCircle2 className="h-4 w-4" /> Save changes</>
                        )}
                      </Button>
                    </div>
                  </motion.form>
                ) : (
                  <motion.div
                    key="view"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="grid gap-4 sm:grid-cols-2"
                  >
                    {[
                      { label: "Full name", value: user.name, icon: UserIcon },
                      { label: "Phone",     value: user.phone ?? "—", icon: Phone },
                      { label: "Email",     value: user.email, icon: Mail },
                      { label: "Role",      value: ROLE_LABELS[user.role] ?? user.role, icon: RoleIcon },
                    ].map(f => (
                      <div key={f.label} className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-4 py-3">
                        <div className="flex items-center gap-2 mb-0.5">
                          <f.icon className="h-3.5 w-3.5 text-[#64748B]" />
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{f.label}</p>
                        </div>
                        <p className="text-sm font-medium text-[#142D4E]">{f.value}</p>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>
          </StaggerItem>

          {/* Profile Picture Settings */}
          <StaggerItem>
            <Card className="p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-[#102A43]">Profile Picture Settings</h2>
                <p className="text-xs text-[#64748B]">
                  Supported formats: JPG, PNG, WebP · Max {AVATAR_MAX_BYTES / 1024 / 1024} MB.
                  Your profile picture appears in the top bar, sidebar and dashboards.
                </p>
              </div>
              <Separator className="mb-5 bg-[#E2E8F0]" />
              <div className="flex flex-col sm:flex-row sm:items-center sm:gap-8">
                <Avatar className="mb-4 h-20 w-20 shrink-0 ring-4 ring-[#E2E8F0] shadow-md sm:mb-0">
                  {user.avatar && <AvatarImage src={user.avatar} alt={user.name} className="object-cover" />}
                  <AvatarFallback className="bg-gradient-to-br from-[#1769AA] to-[#16B8A6] text-white text-xl font-bold">
                    {initials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-2 text-sm text-[#64748B]">
                  <p>✓ Your photo appears in the navigation bar and sidebar</p>
                  <p>✓ Stored securely in Firebase Storage per user</p>
                  <p>✓ Persists after logout and login</p>
                  <p>✓ Each user manages their own independent photo</p>
                </div>
              </div>
            </Card>
          </StaggerItem>

          {/* Account information */}
          <StaggerItem>
            <Card className="p-6">
              <div className="mb-4">
                <h2 className="text-base font-bold text-[#102A43]">Account Information</h2>
                <p className="text-xs text-[#64748B]">Account details managed by Medicure AI and Firebase.</p>
              </div>
              <Separator className="mb-5 bg-[#E2E8F0]" />
              <div className="space-y-3">
                {[
                  { label: "Email address", value: user.email, note: "Managed by Firebase Authentication" },
                  { label: "Account status", value: user.status ?? "active" },
                  { label: "Role", value: ROLE_LABELS[user.role] ?? user.role, note: "Assigned by your administrator" },
                  ...(user.hospitalName ? [{ label: "Hospital", value: user.hospitalName }] : []),
                ].map(row => (
                  <div key={row.label} className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FB] px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">{row.label}</p>
                    <p className="mt-0.5 text-sm font-medium text-[#142D4E]">{row.value}</p>
                    {row.note && <p className="mt-0.5 text-[11px] text-[#64748B]">{row.note}</p>}
                  </div>
                ))}
              </div>
            </Card>
          </StaggerItem>
        </Stagger>
      </div>
    </div>
  );
}
