import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { PublicTeamCardProfile } from "@/lib/types/database";
import { TeamCardClient } from "./team-card-client";

export const dynamic = "force-dynamic";

interface TeamCardPageProps {
  params: Promise<{ tag_code: string }>;
  searchParams: Promise<{ expo?: string }>;
}

export default async function PublicTeamCardPage({
  params,
  searchParams,
}: TeamCardPageProps) {
  const [{ tag_code: rawTagCode }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const tagCode = rawTagCode.trim();
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";

  // Interactive B2B Executive Demo Card (id.chads.mx/c/demo & ?expo=1)
  if (tagCode.toLowerCase() === "demo") {
    const demoProfile: PublicTeamCardProfile = {
      card_id: "demo-team-card-001",
      org_id: "demo-org",
      tag_code: "demo",
      organization_name: "Vértice Desarrollos",
      brand_mark: "V",
      brand_color: "#FF5500",
      seller_id: "demo-seller-1",
      seller_name: "Carlos Garza",
      initials: "CG",
      role_title: "Director Comercial",
      city: "San Pedro Garza García, NL",
      phone_pretty: "81 1234 5678",
      phone_e164: "+528112345678",
      whatsapp_number: "528112345678",
      email: "cgarza@verticedesarrollos.mx",
      catalog_url: "https://app.chads.mx",
      maps_url: "https://maps.google.com/?q=San+Pedro+Garza+Garcia+NL",
      note_title: "Atención personalizada:",
      note_text:
        "Especialista en desarrollos residenciales y comerciales en San Pedro y Monterrey. Lun–Vie 9:00 a 19:00 h · Sáb con previa cita.",
      expo_mode_default: false,
      active_event_name: null,
      has_pin: true,
    };

    return (
      <TeamCardClient
        profile={demoProfile}
        publicUrl={`https://${idDomain}/c/demo`}
        openExpoOnLoad={query.expo === "1"}
        isDemo
      />
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: rows } = await supabase.rpc("get_public_team_card_profile", {
    p_tag_code: tagCode,
  });

  const profile = Array.isArray(rows) ? rows[0] : null;
  if (!profile) {
    notFound();
  }

  return (
    <TeamCardClient
      profile={profile}
      publicUrl={`https://${idDomain}/c/${profile.tag_code}`}
      openExpoOnLoad={query.expo === "1" || profile.expo_mode_default}
      isDemo={false}
    />
  );
}
