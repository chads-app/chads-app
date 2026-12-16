import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { getOrgAiQuotaStatus } from "@/lib/ai/gemini";
import {
  ChadsAgentWorkspace,
  type AgentHubSnapshot,
} from "@/components/chads-agent-workspace";

export const dynamic = "force-dynamic";

export default async function DashboardAssistantPage() {
  const ctx = await requireOrgContext("/dashboard/assistant");

  let snapshot: AgentHubSnapshot = {
    profile: null,
    tags: [],
    leadsCount: 0,
    newLeadsCount: 0,
  };

  if (ctx.mode === "live") {
    const supabase = await createSupabaseServerClient();
    const [profileRes, tagsRes, leadsRes, newLeadsRes] = await Promise.all([
      supabase
        .from("digital_profiles")
        .select(
          "handle, display_name, theme_style, booking_enabled, ai_concierge_enabled"
        )
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("nfc_tags")
        .select("tag_code, destination_url, flow_mode, is_active")
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("crm_leads")
        .select("id", { count: "exact", head: true })
        .eq("org_id", ctx.org.id),
      supabase
        .from("crm_leads")
        .select("id", { count: "exact", head: true })
        .eq("org_id", ctx.org.id)
        .eq("stage", "new"),
    ]);

    snapshot = {
      profile: profileRes.data
        ? {
            handle: profileRes.data.handle,
            displayName: profileRes.data.display_name,
            themeStyle: profileRes.data.theme_style,
            bookingEnabled: Boolean(profileRes.data.booking_enabled),
            aiConciergeEnabled: Boolean(profileRes.data.ai_concierge_enabled),
          }
        : null,
      tags: (tagsRes.data ?? []).map((t) => ({
        tagCode: t.tag_code,
        destinationUrl: t.destination_url,
        flowMode: t.flow_mode,
        isActive: t.is_active,
      })),
      leadsCount: leadsRes.count ?? 0,
      newLeadsCount: newLeadsRes.count ?? 0,
    };
  }

  const quota = await getOrgAiQuotaStatus(ctx.org.id, ctx.org.planTier);

  return (
    <ChadsAgentWorkspace
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
      idDomain={ctx.idDomain}
      initialQuota={{
        planTier: quota.planTier,
        proAddonActive: quota.proAddonActive,
        extraCredits: quota.extraCredits,
        config: quota.config,
        pro: quota.pro,
      }}
      snapshot={snapshot}
    />
  );
}
