import { cookies } from "next/headers";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { DEMO_BRIEF_COOKIE, parseDemoBriefCookie } from "@/lib/demo/brief";
import { resolveOrCreateSalesRep } from "@/lib/demo/sales-rep";
import { DemoSetupClient } from "./demo-setup-client";

export const dynamic = "force-dynamic";

export default async function DemoSetupPage() {
  const [ctx, cookieStore] = await Promise.all([
    requireOrgContext("/demo/setup"),
    cookies(),
  ]);

  const [existingBrief, salesRep] = await Promise.all([
    Promise.resolve(
      parseDemoBriefCookie(cookieStore.get(DEMO_BRIEF_COOKIE)?.value)
    ),
    resolveOrCreateSalesRep(ctx.userEmail, ctx.userId),
  ]);

  return (
    <DemoSetupClient
      initialPlan={existingBrief?.primaryProduct ?? ctx.org.planTier}
      initialBrief={existingBrief}
      salesRep={
        salesRep ?? {
          salesId: 1,
          salesIdStr: "1",
          email: ctx.userEmail ?? "ventas@chads.mx",
          fullName: "Equipo Comercial",
          stats: { linksSent: 0, ordersCount: 0, revenueMxn: 0 },
        }
      }
    />
  );
}
