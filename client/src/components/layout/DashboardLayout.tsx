import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { PageTransition } from "@/components/shared/motion";

/**
 * Application shell shared by every authenticated role area:
 *   collapsible sidebar · glass topbar · animated page transitions.
 * Role separation is untouched — RequireRole route guards and the role-keyed
 * nav registry remain the single source of authorization.
 */
export function DashboardLayout() {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== "undefined"
      ? window.localStorage.getItem("medicure.sidebar.collapsed") === "1"
      : false
  );

  useEffect(() => {
    window.localStorage.setItem("medicure.sidebar.collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  // Reset content scroll when navigating between pages.
  useEffect(() => {
    document.getElementById("dashboard-main")?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-screen overflow-hidden bg-gradient-to-br from-background via-background to-primary/[0.03]">
      <div className="hidden lg:block">
        <Sidebar collapsed={collapsed} />
      </div>
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar
          sidebarCollapsed={collapsed}
          onToggleSidebar={() => setCollapsed(c => !c)}
        />
        <main
          id="dashboard-main"
          className="flex-1 overflow-y-auto scroll-smooth px-4 py-6 lg:px-8"
        >
          <div className="mx-auto w-full max-w-7xl">
            {reduced ? (
              <div key={pathname}>
                <Outlet />
              </div>
            ) : (
              <PageTransition key={pathname}>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.06, duration: 0.25 }}
                >
                  <Outlet />
                </motion.div>
              </PageTransition>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
