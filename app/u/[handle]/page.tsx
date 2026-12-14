import { after } from "next/server";
import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { hasPlanFeature, normalizePlanTier } from "@/lib/plans/entitlements";
import type {
  ProfileBannerStyle,
  ProfileThemeStyle,
  SocialLinkItem,
} from "@/lib/types/database";
import { normalizeBookingConfig } from "@/lib/booking/calendar";
import { PublicProfileClient, type PublicProfileData } from "./profile-client";

export const dynamic = "force-dynamic";

interface PublicProfilePageProps {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ src?: string; theme?: string }>;
}

export default async function PublicProfilePage({
  params,
  searchParams,
}: PublicProfilePageProps) {
  const [{ handle: rawHandle }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const handle = rawHandle.trim().toLowerCase();
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";

  if (handle === "demo") {
    const demoTheme: ProfileThemeStyle =
      query.theme === "dark" || query.theme === "brand" ? query.theme : "light";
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
      themeStyle: demoTheme,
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
      source: query.src === "nfc" ? "nfc_card" : "digital_card",
    };
    return <PublicProfileClient data={demo} />;
  }

  const supabase = getSupabaseAdmin();
  const { data: profile } = await supabase
    .from("digital_profiles")
    .select("*")
    .eq("handle", handle)
    .eq("is_public", true)
    .maybeSingle();

  if (!profile) {
    notFound();
  }

  // Non-blocking profile view increment (zero latency added to visitor)
  after(async () => {
    await supabase.rpc("increment_profile_counter", {
      p_handle: profile.handle,
      p_metric: "views",
    });
  });

  const { data: org } = await supabase
    .from("organizations")
    .select("plan_tier")
    .eq("id", profile.org_id)
    .single();

  const planTier = normalizePlanTier(org?.plan_tier);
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

  const data: PublicProfileData = {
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
    bannerImageUrl: profile.banner_image_url ?? null,
    socialLinks: Array.isArray(profile.social_links)
      ? (profile.social_links as SocialLinkItem[])
      : [],
    canCaptureLead,
    bookingEnabled: Boolean(profile.booking_enabled),
    bookingConfig: normalizeBookingConfig(profile.booking_config),
    source: query.src === "nfc" ? "nfc_card" : "digital_card",
  };

  return <PublicProfileClient data={data} />;
}
