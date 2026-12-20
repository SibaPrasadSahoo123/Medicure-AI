import { Link } from "react-router-dom";
import { HeartPulse } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="container grid gap-8 py-12 md:grid-cols-4">
        <div className="space-y-3">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <HeartPulse className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold">
              Medicure<span className="text-secondary"> AI</span>
            </span>
          </Link>
          <p className="text-sm text-muted-foreground">
            AI-powered multi-hospital healthcare management. Consent-first,
            secure, and human-reviewed.
          </p>
        </div>

        {[
          { title: "Platform", links: [{ label: "Features", href: "#features" }, { label: "How It Works", href: "#how" }, { label: "AI Assistant", href: "#ai" }, { label: "Security", href: "#security" }] },
          { title: "User Roles", links: [{ label: "Roles overview", href: "#roles" }, { label: "Sign in", href: "/login" }, { label: "Create account", href: "/register" }] },
          { title: "Company", links: [{ label: "About", href: "#home" }, { label: "Security", href: "#security" }, { label: "Contact", href: "mailto:support@medicure-ai.example" }] },
        ].map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-sm font-semibold text-foreground">{col.title}</p>
            <ul className="space-y-2">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.href.startsWith("mailto:") ? (
                    <a href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {l.label}
                    </a>
                  ) : l.href.startsWith("/") ? (
                    <Link to={l.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {l.label}
                    </Link>
                  ) : (
                    <a href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="container flex flex-col items-center justify-between gap-2 py-4 text-xs text-muted-foreground sm:flex-row">
          <p>© 2026 Medicure AI. Demo build — fictional data only.</p>
          <p>Built with the MERN stack · No real PHI</p>
        </div>
      </div>
    </footer>
  );
}
