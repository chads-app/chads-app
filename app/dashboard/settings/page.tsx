import { requireOrgContext } from "@/lib/dashboard/org-context";
import { SettingsClient, type OrgSettingsData } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function DashboardSettingsPage() {
  const ctx = await requireOrgContext("/dashboard/settings");

  const data: OrgSettingsData = {
    mode: ctx.mode,
    userEmail: ctx.userEmail,
    appDomain: ctx.appDomain,
    idDomain: ctx.idDomain,
    org: {
      id: ctx.org.id,
      name: ctx.org.name,
      slug: ctx.org.slug,
      planTier: ctx.org.planTier,
      webhookSecret: ctx.org.webhookSecret,
      attributionWindowDays: ctx.org.attributionWindowDays,
      commissionRate: ctx.org.commissionRate,
      brandColor: ctx.org.brandColor,
      brandLogoUrl: ctx.org.brandLogoUrl,
      whatsappDefaultNumber: ctx.org.whatsappDefaultNumber,
    },
  };

  return <SettingsClient initialData={data} />;
}
