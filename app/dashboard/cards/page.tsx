import { redirect } from "next/navigation";
import { loadDashboardForSession } from "@/lib/dashboard/data";
import { hasPlanFeature } from "@/lib/plans/entitlements";
import { CardsDevClient } from "./cards-dev-client";

export const dynamic = "force-dynamic";

interface CardsPageProps {
  searchParams: Promise<{ org?: string; tab?: string }>;
}

export default async function CardsDevPage({ searchParams }: CardsPageProps) {
  const { org, tab } = await searchParams;
  const result = await loadDashboardForSession(org);

  if (result.status === "unauthenticated") {
    redirect("/login?next=/dashboard/cards");
  }

  if (result.status === "needs_onboarding") {
    redirect("/onboarding");
  }

  if (!hasPlanFeature(result.snapshot.org.planTier, "devStudio")) {
    redirect("/dashboard/plans");
  }

  const initialTab =
    tab === "logs" || tab === "stores" || tab === "developers"
      ? tab
      : "cards";

  return (
    <CardsDevClient
      initialSnapshot={result.snapshot}
      initialTab={initialTab}
    />
  );
}
