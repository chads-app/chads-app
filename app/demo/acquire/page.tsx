import { cookies } from "next/headers";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { normalizePlanTier } from "@/lib/plans/entitlements";
import { DEMO_BRIEF_COOKIE, parseDemoBriefCookie } from "@/lib/demo/brief";
import { DemoAcquireClient } from "./demo-acquire-client";

export const dynamic = "force-dynamic";

interface DemoAcquirePageProps {
  searchParams: Promise<{ plan?: string }>;
}

export default async function DemoAcquirePage({
  searchParams,
}: DemoAcquirePageProps) {
  const [ctx, cookieStore, params] = await Promise.all([
    requireOrgContext("/demo/acquire"),
    cookies(),
    searchParams,
  ]);

  const brief = parseDemoBriefCookie(cookieStore.get(DEMO_BRIEF_COOKIE)?.value);
  const initialPlan = params.plan
    ? normalizePlanTier(params.plan)
    : brief?.primaryProduct ?? ctx.org.planTier;

  return (
    <DemoAcquireClient
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
      initialPlan={initialPlan}
      brief={brief}
    />
  );
}
