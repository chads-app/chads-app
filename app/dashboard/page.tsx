import { redirect } from "next/navigation";
import { loadDashboardForSession } from "@/lib/dashboard/data";
import { DashboardClient } from "./dashboard-client";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{ org?: string }>;
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const { org } = await searchParams;
  const result = await loadDashboardForSession(org);

  if (result.status === "unauthenticated") {
    redirect("/login?next=/dashboard");
  }

  if (result.status === "needs_onboarding") {
    redirect("/onboarding");
  }

  return <DashboardClient initialSnapshot={result.snapshot} />;
}
