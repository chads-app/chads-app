import { requireOrgContext } from "@/lib/dashboard/org-context";
import { PlansClient } from "./plans-client";

export const dynamic = "force-dynamic";

export default async function DashboardPlansPage() {
  const ctx = await requireOrgContext("/dashboard/plans");

  return (
    <PlansClient
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
    />
  );
}
