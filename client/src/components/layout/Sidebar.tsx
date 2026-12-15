import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { NAV_BY_ROLE, ROLE_TITLES } from "@/routes/nav";
import { useLanguage } from "@/context/LanguageContext";
import { pharmacyService } from "@/services/resources";

/**
 * Fetches the real awaiting-dispensing count for the pharmacist's
 * Prescriptions sidebar badge. Returns null while loading or on error
 * (badge simply doesn't render in those cases).
 */
function usePrescriptionsBadge(isPharmacist: boolean): string | null {
  const [count, setCount] = useState<string | null>(null);

  useEffect(() => {
    if (!isPharmacist) return;
    let cancelled = false;
    pharmacyService
      .prescriptionStats()
      .then(res => {
        if (cancelled) return;
        const n = res.stats.awaitingDispensing;
        setCount(n > 0 ? String(n) : null);
      })
      .catch(() => {/* silent — no badge shown on error */});
    return () => { cancelled = true; };
  }, [isPharmacist]);

  return count;
}

export function Sidebar() {
  const { user } = useAuth();
  const { t } = useLanguage();
  if (!user) return null;

  const groups = NAV_BY_ROLE[user.role];
  const rxBadge = usePrescriptionsBadge(user.role === "pharmacist");
  const translate = user.role === "patient" ? t : (s: string) => s;

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col bg-primary text-white">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary">
          <HeartPulse className="h-5 w-5 text-white" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold">Medicure AI</p>
          <p className="text-[11px] text-white/60">{ROLE_TITLES[user.role]}</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              {group.label === "Health" || group.label === "Access" ? translate(group.label) : group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                // Replace static badge with live count for pharmacist prescriptions.
                const badge =
                  user.role === "pharmacist" &&
                  item.to === "/app/pharmacy/prescriptions"
                    ? rxBadge
                    : (item.badge ?? null);

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === `/${item.to.split("/").slice(1, 3).join("/")}`}
                    className={({ isActive }) =>
                      cn("sidebar-item", isActive ? "sidebar-item-active" : "sidebar-item-inactive")
                    }
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    <span className="flex-1">{translate(item.label)}</span>
                    {badge && (
                      <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3 text-[11px] text-white/40">
        Medicure AI · Secure session
      </div>
    </aside>
  );
}
