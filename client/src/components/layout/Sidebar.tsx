import { NavLink } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { NAV_BY_ROLE, ROLE_TITLES } from "@/routes/nav";

export function Sidebar() {
  const { user } = useAuth();
  if (!user) return null;

  const groups = NAV_BY_ROLE[user.role];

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
              {group.label}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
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
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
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
        Demo data · v0.1.0
      </div>
    </aside>
  );
}
