import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle, BellRing, Check, Globe, KeyRound, Languages, Loader2, Lock,
  Monitor, Moon, Palette, ShieldCheck, Sun, Trash2, UserCog, Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential,
  reauthenticateWithPopup, sendEmailVerification, updatePassword,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import { useTheme, type Theme } from "@/context/ThemeContext";
import { LANGUAGES, useLanguage, type Lang } from "@/context/LanguageContext";
import { settingsService } from "@/services/resources";
import { apiErrorMessage } from "@/services/api";
import type { UserSettings } from "@/types";

// ── Types ────────────────────────────────────────────────────────────────────

interface NotificationPrefs {
  email: boolean;
  push: boolean;
  accessAlerts: boolean;
}

// ── Toggle switch ─────────────────────────────────────────────────────────────

function Toggle({
  checked, onChange, disabled, label, saving,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
  saving?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
        checked ? "bg-secondary" : "bg-muted border border-border"
      } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
    >
      {saving && (
        <Loader2 className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 animate-spin text-secondary" />
      )}
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? "left-[1.375rem]" : "left-0.5"
        }`}
      />
    </button>
  );
}

// ── Section shell ────────────────────────────────────────────────────────────

function Section({
  icon: Icon, title, description, children,
}: {
  icon: React.ElementType; title: string; description: string; children: React.ReactNode;
}) {
  return (
    <Card className="p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5 text-primary shrink-0">
          <Icon className="h-5 w-5" />
        </div>
        <div className="mb-4 flex-1">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <Separator className="mb-4" />
      {children}
    </Card>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function Settings() {
  const { user, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const { theme, resolvedTheme, setTheme, saving: themeSaving } = useTheme();
  const { lang, setLang, t, saving: langSaving } = useLanguage();

  const [loading, setLoading]     = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [notif, setNotif]         = useState<NotificationPrefs>({ email: true, push: false, accessAlerts: true });

  // Password change state
  const [pwd, setPwd] = useState({ current: "", next: "", confirm: "" });
  const [changingPwd, setChangingPwd] = useState(false);

  // Delete account state
  const [deleteOpen, setDeleteOpen]       = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");   // user must type their email
  const [reAuthPwd, setReAuthPwd]         = useState("");   // only shown when needed
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [needsReAuth, setNeedsReAuth]     = useState(false);

  const firebaseUser  = auth.currentUser;
  const emailVerified = firebaseUser?.emailVerified ?? false;

  // Load saved settings on mount (server is the source of truth).
  useEffect(() => {
    settingsService.get()
      .then(res => {
        const s: UserSettings | undefined = res.settings;
        setNotif({
          email:        s?.notifications?.email        ?? true,
          push:         s?.notifications?.push         ?? false,
          accessAlerts: s?.notifications?.accessAlerts ?? true,
        });
      })
      .catch(e => toast.error(apiErrorMessage(e, "Could not load your settings")))
      .finally(() => setLoading(false));
  }, []);

  /** PATCH one notification preference with optimistic update + revert on failure. */
  const saveNotification = async (key: keyof NotificationPrefs) => {
    const next = !notif[key];
    const prev = notif[key];
    setNotif(p => ({ ...p, [key]: next }));
    setSavingKey(key);
    try {
      await settingsService.patch({ notifications: { [key]: next } });
      const friendly =
        key === "accessAlerts" ? "Access alerts"
        : key === "push"       ? "Push notifications"
        : "Email notifications";
      toast.success(`${friendly} ${next ? "enabled" : "disabled"}.`);
    } catch (e) {
      setNotif(p => ({ ...p, [key]: prev })); // revert
      toast.error(apiErrorMessage(e, "Could not save — change reverted."));
    } finally {
      setSavingKey(null);
    }
  };

  /** Push toggle additionally requires real browser permission. */
  const togglePush = async () => {
    if (!notif.push) {
      if (typeof Notification === "undefined") {
        toast.error("This browser does not support notifications.");
        return;
      }
      if (Notification.permission !== "granted") {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          toast.error("Browser permission denied — push notifications stay off.");
          return;
        }
      }
    }
    await saveNotification("push");
  };

  /** Theme + language changes go through their contexts (backend-persisted). */
  const applyTheme = async (t2: Theme) => {
    try { await setTheme(t2); toast.success(`Theme set to ${t2 === "system" ? "System default" : t2}.`); }
    catch { toast.error("Could not save theme preference."); }
  };

  const applyLang = async (l: Lang) => {
    try { await setLang(l); toast.success(`Language set to ${LANGUAGES.find(x => x.code === l)?.label}.`); }
    catch { toast.error("Could not save language preference."); }
  };

  const changePassword = async () => {
    if (!firebaseUser) { toast.error("No Firebase session. Please sign in again."); return; }
    if (pwd.next.length < 8)  { toast.error("New password must be at least 8 characters."); return; }
    if (pwd.next !== pwd.confirm) { toast.error("New passwords do not match."); return; }
    if (!pwd.current)          { toast.error("Current password is required."); return; }
    setChangingPwd(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email!, pwd.current);
      await reauthenticateWithCredential(firebaseUser, cred);
      await updatePassword(firebaseUser, pwd.next);
      setPwd({ current: "", next: "", confirm: "" });
      toast.success("Password updated successfully.");
    } catch (e) {
      toast.error(apiErrorMessage(e, "Password change failed — check your current password."));
    } finally {
      setChangingPwd(false);
    }
  };

  const resendVerification = async () => {
    if (!firebaseUser) return;
    try {
      await sendEmailVerification(firebaseUser);
      toast.success("Verification email sent — check your inbox.");
    } catch {
      toast.error("Could not send verification email. Try again shortly.");
    }
  };

  /**
   * Delete account flow:
   *   1. If Firebase requires re-authentication, re-auth first (email/password
   *      or Google popup, depending on how the user originally signed in).
   *   2. Call AuthContext.deleteAccount() which deletes the Firebase Auth
   *      credential then soft-deletes the MongoDB document.
   *   3. Navigate to /login.
   */
  const handleDeleteAccount = async () => {
    if (deleteConfirm.trim().toLowerCase() !== user?.email?.toLowerCase()) {
      toast.error("Email does not match. Please type your account email to confirm.");
      return;
    }
    setDeletingAccount(true);
    try {
      // If we need re-auth (previous attempt failed with requires-recent-login),
      // reauthenticate before retrying.
      if (needsReAuth && firebaseUser) {
        const providers = firebaseUser.providerData.map(p => p.providerId);
        if (providers.includes("google.com")) {
          const googleProvider = new GoogleAuthProvider();
          await reauthenticateWithPopup(firebaseUser, googleProvider);
        } else {
          if (!reAuthPwd) {
            toast.error("Enter your current password to confirm deletion.");
            setDeletingAccount(false);
            return;
          }
          const cred = EmailAuthProvider.credential(firebaseUser.email!, reAuthPwd);
          await reauthenticateWithCredential(firebaseUser, cred);
        }
      }

      await deleteAccount();
      toast.success("Your account has been permanently deleted.");
      navigate("/login", { replace: true });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "auth/requires-recent-login") {
        setNeedsReAuth(true);
        toast.error("Please confirm your identity below and click Delete Account again.");
      } else {
        toast.error(apiErrorMessage(err, "Account deletion failed. Please try again."));
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const notifRows = useMemo(() => ([
    {
      key: "email" as const,
      icon: BellRing,
      title: "Email notifications",
      desc:  "Appointment updates, medical reports, prescriptions and important notices by email.",
    },
    {
      key: "push" as const,
      icon: Monitor,
      title: "Push notifications",
      desc:  "Real-time browser alerts. Browser permission is requested when enabling.",
    },
    {
      key: "accessAlerts" as const,
      icon: ShieldCheck,
      title: "Access alerts",
      desc:  "Notify me whenever an authorised professional accesses my medical records.",
    },
  ]), []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" description="Loading your preferences…" />
        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Manage notification, appearance, language, privacy and account preferences." />

      {/* ── Notification Preferences ─────────────────────────────────────── */}
      <Section icon={BellRing} title="Notification Preferences" description="Choose how Medicure AI keeps you informed.">
        <div className="divide-y divide-border">
          {notifRows.map(row => (
            <div key={row.key} className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
              <div className="flex items-start gap-3 min-w-0">
                <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
                  <row.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{row.title}</p>
                  <p className="text-xs text-muted-foreground">{row.desc}</p>
                </div>
              </div>
              <Toggle
                checked={notif[row.key]}
                saving={savingKey === row.key}
                disabled={savingKey === row.key}
                label={row.title}
                onChange={() =>
                  row.key === "push" ? togglePush() : saveNotification(row.key)
                }
              />
            </div>
          ))}
        </div>
      </Section>

      {/* ── Appearance and Theme ─────────────────────────────────────────── */}
      <Section icon={Palette} title="Appearance and Theme" description="Applies instantly across every page and persists to your account.">
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            { value: "light",  label: "Light",         icon: Sun,     hint: "White surfaces, navy sidebar" },
            { value: "dark",   label: "Dark",           icon: Moon,    hint: "Dark navy surfaces, light text" },
            { value: "system", label: "System default", icon: Monitor, hint: "Follows your device setting" },
          ] as { value: Theme; label: string; icon: React.ElementType; hint: string }[]).map(opt => {
            const active = theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => applyTheme(opt.value)}
                disabled={themeSaving}
                className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  active
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border bg-card"
                }`}
              >
                <div className={`rounded-lg p-2 ${active ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>
                  <opt.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    {opt.label}
                    {active && <Check className="h-3.5 w-3.5 text-primary" />}
                  </p>
                  <p className="text-xs text-muted-foreground">{opt.hint}</p>
                </div>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Currently rendering: <span className="font-medium text-foreground capitalize">{resolvedTheme}</span>
          {theme === "system" && " (following your system preference)"}
        </p>
      </Section>

      {/* ── AI Language Preferences ───────────────────────────────────────── */}
      <Section icon={Languages} title="AI Language Preferences" description="UI labels and AI-generated summaries use this language.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LANGUAGES.map(l => {
            const active = lang === l.code;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => applyLang(l.code)}
                disabled={langSaving}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  active ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border bg-card"
                }`}
              >
                <Globe className={`h-4 w-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{l.native}</p>
                  <p className="text-xs text-muted-foreground">{l.label} · {l.bcp47}</p>
                </div>
                {active && <Check className="ml-auto h-4 w-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          AI summaries, OCR and voice workflows will request{" "}
          <span className="font-medium text-foreground">
            {LANGUAGES.find(l => l.code === lang)?.bcp47}
          </span>{" "}
          output. Translated interface labels apply to the Patient Portal navigation and dashboard headings.
        </p>
      </Section>

      {/* ── Privacy and Security ─────────────────────────────────────────── */}
      <Section icon={ShieldCheck} title="Privacy and Security" description="Password, verification and access control.">
        {/* Email verification status */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3">
          <div className="flex items-center gap-3">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Email verification</p>
              <p className="text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={emailVerified ? "success" : "warning"}>
              {emailVerified ? "Verified" : "Not verified"}
            </Badge>
            {!emailVerified && (
              <Button size="sm" variant="outline" onClick={resendVerification}>
                Resend email
              </Button>
            )}
          </div>
        </div>

        {/* Change password */}
        <div className="rounded-xl border border-border bg-muted/20 p-4">
          <div className="mb-3 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Change password</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="pwd-current" className="text-xs">Current password</Label>
              <Input id="pwd-current" type="password" value={pwd.current}
                onChange={e => setPwd(p => ({ ...p, current: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pwd-next" className="text-xs">New password</Label>
              <Input id="pwd-next" type="password" value={pwd.next}
                onChange={e => setPwd(p => ({ ...p, next: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pwd-confirm" className="text-xs">Confirm new password</Label>
              <Input id="pwd-confirm" type="password" value={pwd.confirm}
                onChange={e => setPwd(p => ({ ...p, confirm: e.target.value }))} />
            </div>
          </div>
          <Button className="mt-4" size="sm" onClick={changePassword} disabled={changingPwd}>
            {changingPwd ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating…</> : "Update password"}
          </Button>
        </div>

        {/* Caregiver access */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3">
          <div className="flex items-center gap-3">
            <Users className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Caregiver access management</p>
              <p className="text-xs text-muted-foreground">Grant, extend or revoke caregiver record access.</p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/app/patient/consents">Manage access</Link>
          </Button>
        </div>

        {/* Account deletion */}
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50/60 px-4 py-4 dark:border-red-900/40 dark:bg-red-950/20">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="rounded-lg bg-red-100 p-2 text-red-500 shrink-0 dark:bg-red-950/40">
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-red-700 dark:text-red-400">Delete account</p>
                <p className="mt-0.5 text-xs text-red-600/80 dark:text-red-400/70">
                  Permanently removes your Firebase credentials and anonymises your Medicure AI
                  account. Medical records linked to your account are retained to satisfy
                  healthcare retention obligations but will no longer be accessible to you.
                  <strong className="font-semibold"> This action cannot be undone.</strong>
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="shrink-0 border-red-300 text-red-600 hover:bg-red-50 hover:border-red-400 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
              onClick={() => { setDeleteOpen(true); setDeleteConfirm(""); setReAuthPwd(""); setNeedsReAuth(false); }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete account
            </Button>
          </div>
        </div>

        {/* ── Delete account confirmation dialog ───────────────────────── */}
        <Dialog open={deleteOpen} onOpenChange={(v) => { if (!v && !deletingAccount) setDeleteOpen(false); }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/40">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <DialogTitle className="text-red-700 dark:text-red-400">Delete account permanently</DialogTitle>
              </div>
              <DialogDescription className="mt-2 text-sm text-muted-foreground">
                This will permanently delete your Firebase login credentials and anonymise your
                Medicure AI account. Medical records are retained for legal compliance but will
                no longer be accessible to you. <strong>This cannot be undone.</strong>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="delete-email" className="text-sm font-semibold">
                  Type your email to confirm
                </Label>
                <Input
                  id="delete-email"
                  type="email"
                  placeholder={user?.email ?? "your@email.com"}
                  value={deleteConfirm}
                  onChange={e => setDeleteConfirm(e.target.value)}
                  disabled={deletingAccount}
                  className="border-red-200 focus:ring-red-400"
                  autoComplete="off"
                />
              </div>

              {needsReAuth && (
                <div className="space-y-1.5">
                  {firebaseUser?.providerData.some(p => p.providerId === "google.com") ? (
                    <p className="text-xs text-muted-foreground">
                      You signed in with Google. Click Delete Account below — a Google sign-in
                      popup will confirm your identity.
                    </p>
                  ) : (
                    <>
                      <Label htmlFor="delete-reauth" className="text-sm font-semibold">
                        Current password (re-authentication required)
                      </Label>
                      <Input
                        id="delete-reauth"
                        type="password"
                        placeholder="Enter your current password"
                        value={reAuthPwd}
                        onChange={e => setReAuthPwd(e.target.value)}
                        disabled={deletingAccount}
                        className="border-red-200 focus:ring-red-400"
                      />
                    </>
                  )}
                </div>
              )}

              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/40 dark:bg-amber-950/20">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  ⚠ You will be logged out immediately and will not be able to sign in again.
                </p>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                variant="outline"
                onClick={() => setDeleteOpen(false)}
                disabled={deletingAccount}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteAccount}
                disabled={
                  deletingAccount ||
                  deleteConfirm.trim().toLowerCase() !== user?.email?.toLowerCase()
                }
                className="gap-1.5"
              >
                {deletingAccount ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Deleting…</>
                ) : (
                  <><Trash2 className="h-4 w-4" /> Delete account</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Section>

      {/* ── Account Preferences ──────────────────────────────────────────── */}
      <Section icon={UserCog} title="Account Preferences" description="Personal profile and quick links.">
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" size="sm">
            <Link to="/app/profile">Edit profile information</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/patient/consents">Consent & privacy controls</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/patient/history">{t("Medical History")}</Link>
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Notification, theme and language changes on this page save automatically — there is no
          separate “Save preferences” step.
        </p>
      </Section>
    </div>
  );
}
