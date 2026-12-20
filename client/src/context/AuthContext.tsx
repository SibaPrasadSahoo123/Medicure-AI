import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import type { Role, User } from "@/types";
import { QUICK_LOGIN, QUICK_LOGIN_PASSWORD } from "@/data/demo";
import { normalizeRole, getDashboardRoute } from "@/lib/roles";
import { authService } from "@/services/auth";
import { TOKEN_KEYS, clearSession } from "@/services/api";
import {
  firebaseLogin,
  firebaseRegister,
  firebaseGoogleSignIn,
  firebaseSignOut,
  firebaseForgotPassword,
  firebaseErrorMessage,
} from "@/services/firebaseAuthService";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";

/** Possible authentication states for the UI to react to. */
export type AuthStatus =
  | "loading"       // initial load — don't render anything yet
  | "unauthenticated"
  | "authenticated"
  | "pending_approval"  // authenticated but account is pending/inactive
  | "no_account";   // Firebase session exists but no Medicure account found

interface AuthContextValue {
  user: User | null;
  authStatus: AuthStatus;
  isAuthenticated: boolean;
  loading: boolean;

  // Legacy JWT login (used by quick-login demo panel)
  login: (email: string, password: string) => Promise<User>;
  // Firebase email/password login
  firebaseEmailLogin: (email: string, password: string) => Promise<User>;
  // Firebase Google sign-in
  googleSignIn: () => Promise<User>;
  // Firebase registration
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    phone?: string;
    hospitalName?: string;
    hospitalRegNumber?: string;
  }) => Promise<User>;
  loginAsRole: (role: Role) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: { name?: string; phone?: string; avatar?: string; avatarPublicId?: string }) => Promise<User>;
  /** Update React state + localStorage from an already-saved User without making a second API call. */
  syncUser: (updatedUser: User) => void;
  /** Permanently delete the account: Firebase Auth credential + MongoDB document. */
  deleteAccount: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function storeSession(user: User, accessToken: string, refreshToken: string) {
  localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(user));
  localStorage.setItem(TOKEN_KEYS.access, accessToken);
  localStorage.setItem(TOKEN_KEYS.refresh, refreshToken);
}

function storeFirebaseSession(user: User, firebaseUid: string) {
  localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(user));
  localStorage.setItem(TOKEN_KEYS.firebaseUid, firebaseUid);
  localStorage.removeItem(TOKEN_KEYS.access);
  localStorage.removeItem(TOKEN_KEYS.refresh);
}

/** Canonicalise a verified backend profile: legacy role aliases are mapped,
 *  unknown roles are surfaced untouched (guards then send the user to /unauthorized
 *  rather than silently treating them as patients). */
function toCanonicalUser(u: User | null): User | null {
  if (!u) return null;
  const canonical = normalizeRole(u.role);
  return canonical && canonical !== u.role ? { ...u, role: canonical } : u;
}
function resolveStatus(user: User | null): AuthStatus {
  if (!user) return "unauthenticated";
  if (user.status && user.status !== "active") return "pending_approval";
  return "authenticated";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,       setUser]       = useState<User | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");

  const setUserAndStatus = (u: User | null) => {
    setUser(u);
    setAuthStatus(resolveStatus(u));
  };

  /**
   * On mount, determine initial auth state.
   *
   * Firebase's onAuthStateChanged fires once immediately (synchronously on
   * the next tick) with either a user or null:
   *   - Firebase user present → sync with Express backend (login path, no role sent).
   *   - null → fall back to legacy JWT stored in localStorage.
   *
   * Key behaviour:
   * - We NEVER send `role` during session restore — only the idToken.
   * - If the backend returns 404 (no Medicure account for this Firebase user),
   *   we set authStatus = "no_account" and clear the session so the user sees
   *   a helpful error rather than being redirected to the wrong dashboard.
   */
  useEffect(() => {
    let firstEvent = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Session-restore / login: NO role sent to backend.
          const idToken = await firebaseUser.getIdToken();
          const { post } = await import("@/services/api");
          const res = await post<{ success: boolean; user: User }>("/auth/firebase", {
            idToken,
            // No role — backend finds user by uid/email and returns stored role
          });
          localStorage.setItem(TOKEN_KEYS.firebaseUid, firebaseUser.uid);
          localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(res.user));
          setUserAndStatus(toCanonicalUser(res.user));
        } catch (err: unknown) {
          // Check if this is a 404 (no Medicure account found)
          const status = (err as { response?: { status?: number } })?.response?.status;
          if (status === 404) {
            // Firebase account exists but no Medicure AI account.
            // Don't clear the Firebase session — the user may still register.
            localStorage.removeItem(TOKEN_KEYS.firebaseUid);
            localStorage.removeItem(TOKEN_KEYS.user);
            setUser(null);
            setAuthStatus("no_account");
          } else {
            // Other backend error — treat as unauthenticated
            clearSession();
            setUser(null);
            setAuthStatus("unauthenticated");
          }
        }
        // Note: setUserAndStatus already called setAuthStatus in the success path.
        // The catch blocks above set it explicitly.
        // No additional setAuthStatus needed here.
      } else {
        if (firstEvent) {
          firstEvent = false;
          const token = localStorage.getItem(TOKEN_KEYS.access);
          const fbUid = localStorage.getItem(TOKEN_KEYS.firebaseUid);

          if (fbUid && !token) {
            clearSession();
            setUser(null);
            setAuthStatus("unauthenticated");
          } else if (token) {
            try {
              const res = await authService.me();
              setUser(toCanonicalUser(res.user));
              setAuthStatus(resolveStatus(toCanonicalUser(res.user)));
            } catch {
              clearSession();
              setUser(null);
              setAuthStatus("unauthenticated");
            }
          } else {
            setAuthStatus("unauthenticated");
          }
        }
      }
    });

    return () => unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Legacy JWT login ────────────────────────────────────────────────────
  const login = useCallback(async (email: string, password: string) => {
    const res = await authService.login(email, password);
    const canonicalUser = toCanonicalUser(res.user)!;
    storeSession(canonicalUser, res.accessToken, res.refreshToken);
    setUserAndStatus(canonicalUser);
    return canonicalUser;
  }, []);

  // ── Firebase email/password login ───────────────────────────────────────
  const firebaseEmailLogin = useCallback(async (email: string, password: string) => {
    const res = await firebaseLogin(email, password);
    storeFirebaseSession(toCanonicalUser(res.user)!, res.firebaseUid);
    setUserAndStatus(toCanonicalUser(res.user));
    return toCanonicalUser(res.user)!;
  }, []);

  // ── Firebase Google sign-in ─────────────────────────────────────────────
  const googleSignIn = useCallback(async () => {
    const res = await firebaseGoogleSignIn();
    storeFirebaseSession(toCanonicalUser(res.user)!, res.firebaseUid);
    setUserAndStatus(toCanonicalUser(res.user));
    return toCanonicalUser(res.user)!;
  }, []);

  // ── Firebase registration ───────────────────────────────────────────────
  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      role: string;
      phone?: string;
      hospitalName?: string;
      hospitalRegNumber?: string;
    }) => {
      const res = await firebaseRegister(payload);
      const canonicalUser = toCanonicalUser(res.user)!;
      storeFirebaseSession(canonicalUser, res.firebaseUid);
      setUserAndStatus(canonicalUser);
      return canonicalUser;
    },
    []
  );

  // ── Quick-login helper (demo accounts — legacy JWT) ─────────────────────
  const loginAsRole = useCallback(
    async (role: Role) => {
      const entry = QUICK_LOGIN.find((q) => q.role === role);
      if (!entry) throw new Error("Unknown role");
      return login(entry.email, QUICK_LOGIN_PASSWORD);
    },
    [login]
  );

  // ── Logout ──────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    const isFirebaseUser = !!localStorage.getItem(TOKEN_KEYS.firebaseUid);
    if (isFirebaseUser) {
      await firebaseSignOut().catch(() => {});
    } else {
      authService.logout().catch(() => {});
    }
    clearSession();
    setUser(null);
    setAuthStatus("unauthenticated");
  }, []);

  // ── Forgot password ─────────────────────────────────────────────────────
  const forgotPassword = useCallback(async (email: string) => {
    await firebaseForgotPassword(email);
  }, []);

  // ── Update profile ──────────────────────────────────────────────────────
  const updateProfile = useCallback(async (payload: { name?: string; phone?: string; avatar?: string; avatarPublicId?: string }) => {
    const res = await authService.updateMe(payload);
    localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(res.user));
    setUser(res.user);
    toast.success("Profile updated");
    return res.user;
  }, []);

  /**
   * syncUser — update React state and localStorage from an already-fetched
   * User object (e.g. after an avatar upload that called PUT /auth/me itself).
   * Does NOT make a second API call and does NOT show a "Profile updated" toast.
   */
  const syncUser = useCallback((updatedUser: User) => {
    localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, []);

  /**
   * deleteAccount — permanently removes the account.
   *
   * Order of operations:
   *   1. Delete the Firebase Auth credential (client-side, requires recent login).
   *      This is done first because if the MongoDB step fails we can still try again;
   *      if Firebase deletion fails first, nothing has been destroyed yet.
   *   2. Soft-delete the MongoDB user document via DELETE /auth/me.
   *   3. Clear the local session (same as logout).
   */
  const deleteAccount = useCallback(async () => {
    const firebaseUser = (await import("@/lib/firebase")).auth.currentUser;
    if (!firebaseUser) throw new Error("No Firebase session. Please sign in again and retry.");

    // Step 1 — delete Firebase Auth credential. This requires a recent login;
    // if it throws "requires-recent-login" the caller must reauthenticate first.
    const { deleteUser } = await import("firebase/auth");
    await deleteUser(firebaseUser);

    // Step 2 — soft-delete MongoDB document (best-effort — Firebase is already gone).
    try {
      await authService.deleteMe();
    } catch {
      // Log silently — the Firebase account is already removed so the user
      // can no longer authenticate. MongoDB cleanup is cosmetic at this point.
    }

    // Step 3 — clear local session exactly like logout.
    clearSession();
    setUser(null);
    setAuthStatus("unauthenticated");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authStatus,
      isAuthenticated: authStatus === "authenticated",
      loading: authStatus === "loading",
      login,
      firebaseEmailLogin,
      googleSignIn,
      register,
      loginAsRole,
      logout,
      updateProfile,
      syncUser,
      deleteAccount,
      forgotPassword,
    }),
    [user, authStatus, login, firebaseEmailLogin, googleSignIn, register, loginAsRole, logout, updateProfile, syncUser, deleteAccount, forgotPassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

// eslint-disable-next-line react-refresh/only-export-components
export function roleDashboardPath(role: Role): string {
  // Central utility — never falls back to the patient dashboard for unknown roles.
  const route = getDashboardRoute(role);
  if (!route) throw new Error(`Unknown or unsupported role: ${String(role)}`);
  return route;
}

export { firebaseErrorMessage };
