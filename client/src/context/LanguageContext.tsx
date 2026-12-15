/**
 * LanguageContext — UI language + AI language management.
 *
 * Provides `t(key)` with English fallback for translated Patient Portal
 * labels, and `aiLanguage` (BCP-47 code) that AI summary / OCR / voice
 * features should pass to the backend. Preference persists via PATCH
 * /settings with a localStorage mirror for instant restore on refresh.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState,
  type ReactNode,
} from "react";
import { settingsService } from "@/services/resources";
import { useAuth } from "@/context/AuthContext";

export type Lang = "en" | "hi" | "or" | "te";
const LS_KEY = "med_ai_lang";

export const LANGUAGES: { code: Lang; label: string; native: string; bcp47: string }[] = [
  { code: "en", label: "English", native: "English",      bcp47: "en-IN" },
  { code: "hi", label: "Hindi",   native: "हिन्दी",        bcp47: "hi-IN" },
  { code: "or", label: "Odia",    native: "ଓଡ଼ିଆ",         bcp47: "or-IN" },
  { code: "te", label: "Telugu",  native: "తెలుగు",        bcp47: "te-IN" },
];

const RESOURCES: Record<Lang, Record<string, string>> = {
  en: {},
  hi: {
    "Dashboard": "डैशबोर्ड", "Book Appointment": "अपॉइंटमेंट बुक करें",
    "Medical Records": "मेडिकल रिकॉर्ड्स", "AI Health Summary": "एआई हेल्थ समरी",
    "Consents": "सहमति", "Bills": "बिल", "Medical History": "मेडिकल इतिहास",
    "My Appointments": "मेरे अपॉइंटमेंट", "Active Consents": "सक्रिय सहमतियाँ",
    "Pending Bills": "बकाया बिल", "Quick Access": "त्वरित पहुँच",
    "Book now": "अभी बुक करें", "View all": "सभी देखें", "Manage": "प्रबंधित करें",
    "Health": "स्वास्थ्य", "Access": "पहुँच", "Settings": "सेटिंग्स",
    "Notifications": "सूचनाएँ", "Upcoming": "आगामी",
  },
  or: {
    "Dashboard": "ଡାସବୋର୍ଡ", "Book Appointment": "ଅପଏଣ୍ଟମେଣ୍ଟ ବୁକ କରନ୍ତୁ",
    "Medical Records": "ମେଡିକାଲ ରେକର୍ଡ", "AI Health Summary": "AI ସ୍ୱାସ୍ଥ୍ୟ ସାରାଂଶ",
    "Consents": "ସମ୍ମତି", "Bills": "ବିଲ", "Medical History": "ମେଡିକାଲ ଇତିହାସ",
    "My Appointments": "ମୋର ଅପଏଣ୍ଟମେଣ୍ଟ", "Active Consents": "ସକ୍ରିୟ ସମ୍ମତି",
    "Pending Bills": "ବାକି ବିଲ", "Quick Access": "ଶୀଘ୍ର ପ୍ରବେଶ",
    "Book now": "ଏବେ ବୁକ କରନ୍ତୁ", "View all": "ସବୁ ଦେଖନ୍ତୁ", "Manage": "ପରିଚାଳନା କରନ୍ତୁ",
    "Health": "ସ୍ୱାସ୍ଥ୍ୟ", "Access": "ପ୍ରବେଶ", "Settings": "ସେଟିଙ୍ଗ",
    "Notifications": "ଜାଣିବା", "Upcoming": "ଆସୁଥିବା",
  },
  te: {
    "Dashboard": "డాష్‌బోర్డ్", "Book Appointment": "అపాయింట్‌మెంట్ బుక్ చేయండి",
    "Medical Records": "మెడికల్ రికార్డులు", "AI Health Summary": "AI ఆరోగ్య సారాంశం",
    "Consents": "అంగీకారాలు", "Bills": "బిల్లులు", "Medical History": "వైద్య చరిత్ర",
    "My Appointments": "నా అపాయింట్‌మెంట్లు", "Active Consents": "క్రియాశీల అంగీకారాలు",
    "Pending Bills": "పెండింగ్ బిల్లులు", "Quick Access": "త్వరిత యాక్సెస్",
    "Book now": "ఇప్పుడే బుక్ చేయండి", "View all": "అన్నీ చూడండి", "Manage": "నిర్వహించండి",
    "Health": "ఆరోగ్యం", "Access": "యాక్సెస్", "Settings": "సెట్టింగ్‌లు",
    "Notifications": "నోటిఫికేషన్లు", "Upcoming": "రాబోయే",
  },
};

interface LanguageContextValue {
  lang: Lang;
  aiLanguage: string;             // BCP-47 code for backend AI services
  setLang: (l: Lang) => Promise<void>;
  t: (key: string) => string;     // translate with English fallback
  saving: boolean;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem(LS_KEY) as Lang | null;
    return saved === "hi" || saved === "or" || saved === "te" ? saved : "en";
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    settingsService.get()
      .then(res => {
        const l = res.settings?.preferences?.aiLanguage;
        if (l === "hi" || l === "or" || l === "te" || l === "en") {
          localStorage.setItem(LS_KEY, l);
          setLangState(l);
        }
      })
      .catch(() => {/* keep localStorage */ });
  }, [isAuthenticated]);

  const setLang = useCallback(async (l: Lang) => {
    localStorage.setItem(LS_KEY, l);
    setLangState(l);
    setSaving(true);
    try {
      await settingsService.patch({ preferences: { aiLanguage: l } });
    } catch {
      console.warn("[LanguageContext] Failed to persist language preference");
    } finally {
      setSaving(false);
    }
  }, []);

  const t = useCallback((key: string) => RESOURCES[lang][key] ?? key, [lang]);

  const value = useMemo(() => ({
    lang,
    aiLanguage: LANGUAGES.find(l => l.code === lang)?.bcp47 ?? "en-IN",
    setLang,
    t,
    saving,
  }), [lang, setLang, t, saving]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
