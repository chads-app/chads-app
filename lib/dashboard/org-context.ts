import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePlanTier, type PlanTier } from "@/lib/plans/entitlements";
import {
  isChadsDomainEmail,
  resolveDemoOrgIdForStaff,
} from "@/lib/demo/sales-rep";

export interface AuthenticatedOrgContext {
  mode: "live" | "demo";
  userId: string | null;
  userEmail: string | null;
  idDomain: string;
  appDomain: string;
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
    brandLogoUrl: string | null;
    whatsappDefaultNumber: string | null;
    attributionWindowDays: number;
    commissionRate: number;
    webhookSecret: string;
  };
}

export async function requireOrgContext(
  nextPath: string
): Promise<AuthenticatedOrgContext> {
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";
  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "app.chads.mx";

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      mode: "demo",
      userId: null,
      userEmail: "demo@chads.mx",
      idDomain,
      appDomain,
      org: {
        id: "00000000-0000-4000-8000-000000000001",
        name: "Chads Demo Brand",
        slug: "chads-demo",
        planTier: "omni",
        brandColor: "#FF5500",
        brandLogoUrl: null,
        whatsappDefaultNumber: "+525512345678",
        attributionWindowDays: 14,
        commissionRate: 0.05,
        webhookSecret: "chads_demo_webhook_secret_change_me",
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  const hdrs = await headers();
  const host = (hdrs.get("host") ?? "").split(":")[0].toLowerCase();
  const demoDomain = (
    process.env.NEXT_PUBLIC_DEMO_DOMAIN ?? "demo.chads.mx"
  ).toLowerCase();
  const isDemoContext = host === demoDomain || nextPath.startsWith("/demo");

  let preferredDemoOrgId: string | null = null;
  if (isDemoContext) {
    if (!isChadsDomainEmail(user.email)) {
      redirect("/login?error=demo_chads_only");
    }
    preferredDemoOrgId = await resolveDemoOrgIdForStaff(user.id);
  }

  const orgQuery = supabase
    .from("organizations")
    .select(
      "id, name, slug, plan_tier, brand_color, brand_logo_url, whatsapp_default_number, attribution_window_days, commission_rate, webhook_secret"
    );

  const { data: org } = preferredDemoOrgId
    ? await orgQuery.eq("id", preferredDemoOrgId).maybeSingle()
    : await orgQuery.order("created_at", { ascending: true }).limit(1).maybeSingle();

  if (!org) {
    redirect("/onboarding");
  }

  return {
    mode: "live",
    userId: user.id,
    userEmail: user.email ?? null,
    idDomain,
    appDomain,
    org: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      planTier: normalizePlanTier(org.plan_tier),
      brandColor: org.brand_color ?? "#FF5500",
      brandLogoUrl: org.brand_logo_url ?? null,
      whatsappDefaultNumber: org.whatsapp_default_number ?? null,
      attributionWindowDays: org.attribution_window_days,
      commissionRate: Number(org.commission_rate ?? 0.05),
      webhookSecret: org.webhook_secret,
    },
  };
}
