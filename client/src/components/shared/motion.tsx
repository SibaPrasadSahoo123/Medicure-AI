/**
 * Medicure AI — shared animation primitives (framer-motion).
 * Professional, subtle motion only; every primitive honours the user's
 * prefers-reduced-motion setting by falling back to static rendering.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const EASE = "easeOut" as const;

/** Reveal-on-scroll container (landing sections, dashboards content blocks). */
export function FadeIn({
  children,
  delay = 0,
  y = 14,
  className,
  once = true,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  once?: boolean;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: "-40px" }}
      transition={{ duration: 0.45, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** Parent for staggered card groups. */
export function Stagger({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: 0.06, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Child of <Stagger> — one card's entrance. */
export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Page-transition wrapper — mount on route change inside DashboardLayout. */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const { pathname } = useLocation();
  if (reduced) return <div key={pathname}>{children}</div>;
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Animated numeric counter. Animates only when the target is a plain
 * number (optionally prefixed with ₹/% or containing separators); anything
 * else renders as-is so real backend values are never distorted.
 */
export function CountUpValue({ value, className }: { value: string; className?: string }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20px" });
  const [display, setDisplay] = useState(reduced ? value : "\u2014");

  useEffect(() => {
    const raw = String(value ?? "");
    const match = raw.match(/^\s*([₹$]?\s*)([\d,\.]+)(\s*%?)\s*$/);
    if (!match) {
      setDisplay(raw);
      return;
    }
    if (reduced || !inView) {
      setDisplay(raw);
      return;
    }
    const [, prefix = "", digits = "", suffix = ""] = match;
    const target = Number(digits.replace(/,/g, ""));
    if (!Number.isFinite(target)) {
      setDisplay(raw);
      return;
    }
    const decimals = digits.includes(".") ? digits.split(".")[1].length : 0;
    const dur = 700;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = target * eased;
      setDisplay(
        `${prefix}${cur.toLocaleString(undefined, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })}${suffix}`
      );
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced, inView]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {display}
    </span>
  );
}
