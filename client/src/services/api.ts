import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:5000/api";

export const TOKEN_KEYS = {
  access: "sm_access_token",
  refresh: "sm_refresh_token",
  user: "sm_user",
  /**
   * When a user authenticates via Firebase we store their Firebase UID here
   * so the refresh interceptor knows to use a Firebase ID token instead of
   * a JWT refresh token.
   */
  firebaseUid: "sm_firebase_uid",
} as const;

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
  timeout: 90000,  // 90 s — Gemini analysis can take up to ~55 s + server overhead
});

/**
 * Lazy-import the Firebase auth module to avoid a circular dependency and
 * to keep Firebase out of bundles that never use it.
 */
async function getFirebaseIdToken(): Promise<string | null> {
  try {
    const { auth } = await import("@/lib/firebase");
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return null;
    return await firebaseUser.getIdToken(/* forceRefresh */ false);
  } catch {
    return null;
  }
}

// Attach the best available token to every request.
api.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const firebaseUid = localStorage.getItem(TOKEN_KEYS.firebaseUid);

  if (firebaseUid) {
    // Firebase-authenticated user: attach a fresh Firebase ID token.
    const idToken = await getFirebaseIdToken();
    if (idToken) {
      config.headers.Authorization = `Firebase ${idToken}`;
      return config;
    }
  }

  // Legacy JWT user (demo / existing accounts).
  const token = localStorage.getItem(TOKEN_KEYS.access);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;

// On 401, attempt a single token refresh; otherwise send the user to login.
api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const status = error.response?.status;

    // Don't retry auth endpoints themselves.
    const isAuthCall = original?.url?.includes("/auth/");
    const isFirebaseUser = !!localStorage.getItem(TOKEN_KEYS.firebaseUid);

    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;

      if (isFirebaseUser) {
        // Firebase tokens are self-refreshing — force a fresh token and retry.
        const idToken = await getFirebaseIdToken();
        if (idToken) {
          original.headers.Authorization = `Firebase ${idToken}`;
          return api(original);
        }
        clearSession();
        if (window.location.pathname !== "/login") window.location.href = "/login";
        return Promise.reject(error);
      }

      // Legacy JWT refresh flow.
      const refreshToken = localStorage.getItem(TOKEN_KEYS.refresh);
      if (refreshToken && !isRefreshing) {
        isRefreshing = true;
        try {
          const { data } = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
          localStorage.setItem(TOKEN_KEYS.access, data.accessToken);
          original.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(original);
        } catch {
          clearSession();
          if (window.location.pathname !== "/login") window.location.href = "/login";
          return Promise.reject(error);
        } finally {
          isRefreshing = false;
        }
      }
    }

    return Promise.reject(error);
  }
);

export function clearSession() {
  localStorage.removeItem(TOKEN_KEYS.access);
  localStorage.removeItem(TOKEN_KEYS.refresh);
  localStorage.removeItem(TOKEN_KEYS.user);
  localStorage.removeItem(TOKEN_KEYS.firebaseUid);
}

/**
 * Normalise an axios error into a user-facing message.
 */
export function apiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; details?: unknown } | undefined;
    if (data?.message) return data.message;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

/** Convenience GET that returns response.data directly. */
export async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const res = await api.get<T>(url, { params });
  return res.data;
}

/** Convenience POST. */
export async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await api.post<T>(url, body);
  return res.data;
}

/** Convenience PATCH. */
export async function patch<T>(url: string, body?: unknown): Promise<T> {
  const res = await api.patch<T>(url, body);
  return res.data;
}

/** Convenience PUT. */
export async function put<T>(url: string, body?: unknown): Promise<T> {
  const res = await api.put<T>(url, body);
  return res.data;
}
