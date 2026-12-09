import { useParams } from "react-router-dom";
import { Construction } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ROLE_TITLES } from "@/routes/nav";
import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS } from "@/data/demo";

function humanize(s: string) {
  return s
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Generic placeholder for sub-section routes. Navigation is fully functional;
 * this marks sections scheduled for later phases (per tasks.md) so nothing 404s.
 */
export default function Placeholder() {
  const { section } = useParams();
  const { user } = useAuth();
  const title = section ? humanize(section) : "Section";

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={
          user
            ? `${ROLE_TITLES[user.role]} · ${ROLE_LABELS[user.role]} workspace`
            : "Medicure AI"
        }
      />
      <EmptyState
        icon={Construction}
        title={`${title} is part of the next build phase`}
        description="This section is scaffolded and reachable. Functional implementation is scheduled in a later phase per the approved tasks.md. Demo data and backend integration will be added there."
      />
    </div>
  );
}
