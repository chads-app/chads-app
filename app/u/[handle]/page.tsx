import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { hasPlanFeature, normalizePlanTier } from "@/lib/plans/entitlements";
import type {
  DigitalProfileRow,
  ProfileBannerStyle,
  ProfileButtonShape,
  ProfileThemeStyle,
  SocialLinkItem,
} from "@/lib/types/database";
import { normalizeBookingConfig } from "@/lib/booking/calendar";
import { PublicProfileClient, type PublicProfileData } from "./profile-client";

// True ISR + Vercel Edge CDN caching (60s TTL + instant invalidation via revalidatePath/revalidateTag on profile save)
export const dynamic = "force-static";
export const dynamicParams = true;
export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

interface PublicProfilePageProps {
  params: Promise<{ handle: string }>;
}

type ProfileWithOrg = DigitalProfileRow & {
  organizations?: { plan_tier?: string | null } | Array<{ plan_tier?: string | null }> | null;
};

async function fetchPublicProfile(handle: string): Promise<PublicProfileData | null> {
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";
  const supabase = getSupabaseAdmin();

  const { data: rawProfile } = await supabase
    .from("digital_profiles")
    .select("*, organizations(plan_tier)")
    .eq("handle", handle)
    .eq("is_public", true)
    .maybeSingle();

  const profile = rawProfile as ProfileWithOrg | null;
  if (!profile) {
    return null;
  }

  const joinedOrg = Array.isArray(profile.organizations)
    ? profile.organizations[0]
    : profile.organizations;
  let rawPlanTier = joinedOrg?.plan_tier ?? null;

  if (!rawPlanTier) {
    const { data: org } = await supabase
      .from("organizations")
      .select("plan_tier")
      .eq("id", profile.org_id)
      .single();
    rawPlanTier = org?.plan_tier ?? null;
  }

  const planTier = normalizePlanTier(rawPlanTier);
  const canCaptureLead =
    profile.lead_capture_enabled && hasPlanFeature(planTier, "miniCrm");

  const themeStyle: ProfileThemeStyle =
    profile.theme_style === "dark" || profile.theme_style === "brand"
      ? profile.theme_style
      : "light";

  const bannerStyle: ProfileBannerStyle =
    profile.banner_style === "solid" ||
    profile.banner_style === "gradient" ||
    profile.banner_style === "image"
      ? profile.banner_style
      : "gradient";

  const buttonShape: ProfileButtonShape =
    profile.button_shape === "pill" || profile.button_shape === "square"
      ? profile.button_shape
      : "rounded";

  return {
    isDemo: false,
    handle: profile.handle,
    publicUrl: `https://${idDomain}/u/${profile.handle}`,
    displayName: profile.display_name,
    jobTitle: profile.job_title,
    companyName: profile.company_name,
    bio: profile.bio,
    avatarUrl: profile.avatar_url,
    phone: profile.phone,
    whatsapp: profile.whatsapp,
    email: profile.email,
    websiteUrl: profile.website_url,
    websiteLabel: profile.website_label?.trim() || "Sitio web",
    accentColor: profile.accent_color || "#FF5500",
    themeStyle,
    bannerStyle,
    bannerSecondaryColor: profile.banner_secondary_color || "#111111",
    bannerImageUrl: profile.banner_image_url ?? null,
    buttonShape,
    socialLinks: Array.isArray(profile.social_links)
      ? (profile.social_links as SocialLinkItem[])
      : [],
    canCaptureLead,
    bookingEnabled: Boolean(profile.booking_enabled),
    bookingConfig: normalizeBookingConfig(profile.booking_config),
    aiConciergeEnabled:
      Boolean(profile.ai_concierge_enabled) && planTier !== "free",
    source: "digital_card",
  };
}

function getCachedPublicProfile(handle: string): Promise<PublicProfileData | null> {
  return unstable_cache(
    async () => fetchPublicProfile(handle),
    ["public-profile", handle],
    { revalidate: 60, tags: [`profile:${handle}`] }
  )();
}

export default async function PublicProfilePage({
  params,
}: PublicProfilePageProps) {
  const { handle: rawHandle } = await params;
  const handle = rawHandle.trim().toLowerCase();
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";

  if (handle === "demo") {
    const demo: PublicProfileData = {
      isDemo: true,
      handle: "demo",
      publicUrl: `https://${idDomain}/u/demo`,
      displayName: "Sofía Ramírez",
      jobTitle: "Directora Comercial",
      companyName: "Chads Demo Brand",
      bio: "Conectando retail físico con e-commerce en México. Escríbeme directo o guarda mi contacto en un toque.",
      avatarUrl: null,
      phone: "+52 55 1234 5678",
      whatsapp: "+525512345678",
      email: "sofia@chads.mx",
      websiteUrl: "https://app.chads.mx",
      websiteLabel: "Sitio web",
      accentColor: "#FF5500",
      themeStyle: "light",
      bannerStyle: "gradient",
      bannerImageUrl: null,
      socialLinks: [
        { label: "LinkedIn", url: "https://linkedin.com" },
        { label: "Instagram", url: "https://instagram.com" },
      ],
      canCaptureLead: true,
      bookingEnabled: true,
      bookingConfig: normalizeBookingConfig({
        mode: "chads",
        title: "Reunión de 30 min",
        durationMin: 30,
        locationType: "google_meet",
      }),
      source: "digital_card",
    };
    return <PublicProfileClient data={demo} />;
  }

  const data = await getCachedPublicProfile(handle);

  if (!data) {
    notFound();
  }

  return <PublicProfileClient data={data} />;
}
