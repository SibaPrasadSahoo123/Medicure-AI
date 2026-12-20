import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { HeartPulse, LogOut } from "lucide-react";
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

/**
 * Role-keyed sidebar with collapsible icon-rail mode, an animated active
 * indicator, live pharmacist badge and logout. Nav data, translation and
 * badge behaviour are unchanged from the previous implementation.
 */
export function Sidebar({ collapsed = false }: { collapsed?: boolean }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  if (!user) return null;

  const groups = NAV_BY_ROLE[user.role];
  const rxBadge = usePrescriptionsBadge(user.role === "pharmacist");
  const translate = user.role === "patient" ? t : (s: string) => s;

  const width = collapsed ? "w-[76px]" : "w-64";

  const aside = (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col bg-gradient-to-b from-primary via-primary to-primary/95 text-white shadow-[4px_0_24px_-12px_rgb(15_39_71/0.35)]",
        width
      )}
    >
      {/* Brand */}
      <div className={cn("flex h-16 items-center gap-2.5 px-4", collapsed && "justify-center px-0")}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-secondary to-secondary/80 shadow-inner">
          <HeartPulse className="h-5 w-5 text-white" />
        </div>
        {!collapsed && (
          <div className="flex-1 leading-tight min-w-0">
            <p className="text-sm font-bold tracking-tight">Medicure AI</p>
            <p className="text-[11px] text-white/60">{ROLE_TITLES[user.role]}</p>
          </div>
        )}
        {!collapsed && user.avatar && (
          <img
            src={user.avatar}
            alt={user.name}
            className="h-7 w-7 shrink-0 rounded-full border border-white/20 object-cover"
          />
        )}
        {!collapsed && !user.avatar && (
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[10px] font-bold text-white">
            {user.name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase()}
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            {!collapsed && (
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/35">
                {group.label === "Health" || group.label === "Access" ? translate(group.label) : group.label}
              </p>
            )}
            {collapsed && <div className="mx-auto mb-3 h-px w-8 bg-white/10" />}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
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
                    title={collapsed ? translate(item.label) : undefined}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                        collapsed && "justify-center px-0",
                        isActive
                          ? "text-white"
                          : "text-white/65 hover:bg-white/10 hover:text-white"
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && !reduced && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            className="absolute inset-0 rounded-lg bg-white/15 ring-1 ring-inset ring-white/10"
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          />
                        )}
                        {isActive && reduced && (
                          <span className="absolute inset-0 rounded-lg bg-white/15 ring-1 ring-inset ring-white/10" />
                        )}
                        <Icon className="relative h-[18px] w-[18px] shrink-0" />
                        {!collapsed && (
                          <span className="relative flex-1 truncate text-left">
                            {translate(item.label)}
                          </span>
                        )}
                        {!collapsed && badge && (
                          <span className="relative rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                            {badge}
                          </span>
                        )}
                        {collapsed && badge && (
                          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-secondary ring-2 ring-primary" />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer — secure session + logout */}
      <div className={cn("border-t border-white/10 p-3", collapsed && "px-1.5")}>
        {!collapsed && (
          <p className="px-2 pb-2 text-[11px] text-white/40">
            Medicure AI · Secure session
          </p>
        )}
        <button
          onClick={() => {
            logout();
            navigate("/login");
          }}
          className={cn(
            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/65 transition-colors hover:bg-white/10 hover:text-white",
            collapsed && "justify-center px-0"
          )}
          title="Logout"
        >
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className={cn("h-[18px] w-[18px] shrink-0 rounded-full object-cover", !collapsed && "hidden")}
            />
          ) : null}
          <LogOut className={cn("h-[18px] w-[18px] shrink-0", user.avatar && collapsed ? "hidden" : "")} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );

  if (reduced) return aside;

  return (
    <motion.div
      initial={false}
      animate={{ width: collapsed ? 76 : 256 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="hidden h-full lg:block"
      aria-hidden={false}
    >
      {aside}
    </motion.div>
  );
}
