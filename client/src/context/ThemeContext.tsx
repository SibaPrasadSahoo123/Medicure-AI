/**
 * ThemeContext — centralised Light / Dark / System theme management.
 *
 * - Applies by toggling the `dark` class on <html> (Tailwind darkMode:"class").
 * - "system" follows prefers-color-scheme and reacts to OS changes live.
 * - Preference persists to the backend (`PATCH /settings`), with a
 *   localStorage mirror so the theme is correct on the very first paint
 *   after refresh (no flash of the wrong theme) even before the API responds.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
  type ReactNode,
} from "react";
import { settingsService } from "@/services/resources";
import { useAuth } from "@/context/AuthContext";

export type Theme = "light" | "dark" | "system";
const LS_KEY = "med_theme";

interface ThemeContextValue {
  theme: Theme;                 // stored preference
  resolvedTheme: "light" | "dark"; // what is actually rendered
  setTheme: (t: Theme) => Promise<void>; // applies + saves
  saving: boolean;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function systemPrefersDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyToDom(pref: Theme): "light" | "dark" {
  const effective = pref === "system" ? (systemPrefersDark() ? "dark" : "light") : pref;
  document.documentElement.classList.toggle("dark", effective === "dark");
  return effective;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  // Read localStorage synchronously on first render → avoids theme flash.
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem(LS_KEY) as Theme | null;
    return saved === "dark" || saved === "system" ? saved : "light";
  });
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() => applyToDom(
    (localStorage.getItem(LS_KEY) as Theme | null) ?? "light"
  ));
  const [saving, setSaving] = useState(false);

  // React to OS theme changes when preference is "system".
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => { if (theme === "system") setResolvedTheme(applyToDom("system")); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  // Load saved theme from the backend once authenticated (server wins).
  useEffect(() => {
    if (!isAuthenticated) return;
    settingsService.get()
      .then(res => {
        const t = res.settings?.appearance?.theme;
        if (t === "light" || t === "dark" || t === "system") {
          localStorage.setItem(LS_KEY, t);
          setThemeState(t);
          setResolvedTheme(applyToDom(t));
        }
      })
      .catch(() => {/* offline: keep localStorage value */ });
  }, [isAuthenticated]);

  const setTheme = useCallback(async (t: Theme) => {
    // 1. Apply immediately for instant feedback.
    localStorage.setItem(LS_KEY, t);
    setThemeState(t);
    setResolvedTheme(applyToDom(t));
    // 2. Persist to backend.
    setSaving(true);
    try {
      await settingsService.patch({ appearance: { theme: t } });
    } catch {
      // Leave the local application intact but surface failure via console;
      // Settings page toasts handle user-facing messaging.
      console.warn("[ThemeContext] Failed to persist theme preference");
    } finally {
      setSaving(false);
    }
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, saving }),
    [theme, resolvedTheme, setTheme, saving]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
