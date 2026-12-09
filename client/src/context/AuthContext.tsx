import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Role, User } from "@/types";
import { ROLE_DASHBOARD_PATHS, QUICK_LOGIN, QUICK_LOGIN_PASSWORD } from "@/data/demo";
import { authService } from "@/services/auth";
import { TOKEN_KEYS, clearSession } from "@/services/api";
import { toast } from "sonner";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: string;
    phone?: string;
  }) => Promise<User>;
  loginAsRole: (role: Role) => Promise<User>;
  logout: () => void;
  updateProfile: (payload: { name?: string; phone?: string }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function storeSession(user: User, accessToken: string, refreshToken: string) {
  localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(user));
  localStorage.setItem(TOKEN_KEYS.access, accessToken);
  localStorage.setItem(TOKEN_KEYS.refresh, refreshToken);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // On mount: if a token is stored, validate it by loading /auth/me.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEYS.access);
    if (!token) {
      setLoading(false);
      return;
    }
    authService
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authService.login(email, password);
    storeSession(res.user, res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; role: string; phone?: string }) => {
      const res = await authService.register(payload);
      storeSession(res.user, res.accessToken, res.refreshToken);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const loginAsRole = useCallback(
    async (role: Role) => {
      const entry = QUICK_LOGIN.find((q) => q.role === role);
      if (!entry) throw new Error("Unknown role");
      return login(entry.email, QUICK_LOGIN_PASSWORD);
    },
    [login]
  );

  const logout = useCallback(() => {
    authService.logout().catch(() => {});
    clearSession();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (payload: { name?: string; phone?: string }) => {
    const res = await authService.updateMe(payload);
    localStorage.setItem(TOKEN_KEYS.user, JSON.stringify(res.user));
    setUser(res.user);
    toast.success("Profile updated");
    return res.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      loading,
      login,
      register,
      loginAsRole,
      logout,
      updateProfile,
    }),
    [user, loading, login, register, loginAsRole, logout, updateProfile]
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
  return ROLE_DASHBOARD_PATHS[role];
}
