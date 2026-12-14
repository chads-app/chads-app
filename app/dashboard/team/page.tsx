import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { hasPlanFeature } from "@/lib/plans/entitlements";
import type {
  CrmLeadRow,
  TeamCardRow,
  TeamCheckinRow,
} from "@/lib/types/database";
import {
  TeamDashboardClient,
  type SafeTeamSeller,
} from "./team-dashboard-client";

export const dynamic = "force-dynamic";

export default async function ChadTeamsPage() {
  const ctx = await requireOrgContext("/dashboard/team");
  const unlocked = hasPlanFeature(ctx.org.planTier, "teamsSuite");

  let sellers: SafeTeamSeller[] = [];
  let cards: TeamCardRow[] = [];
  let leads: CrmLeadRow[] = [];
  let checkins: TeamCheckinRow[] = [];

  if (ctx.mode === "live" && unlocked) {
    const supabase = await createSupabaseServerClient();
    const [sellersRes, cardsRes, leadsRes, checkinsRes] = await Promise.all([
      supabase
        .from("team_sellers")
        .select(
          "id, org_id, full_name, initials, role_title, city, phone_pretty, phone_e164, whatsapp_number, email, catalog_url, maps_url, note_title, note_text, active, created_at, updated_at, pin_hash"
        )
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("team_cards")
        .select("*")
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("crm_leads")
        .select("*")
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("team_checkins")
        .select("*")
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    sellers = (sellersRes.data ?? []).map(({ pin_hash, ...rest }) => ({
      ...rest,
      has_pin: Boolean(pin_hash),
    }));
    cards = cardsRes.data ?? [];
    leads = (leadsRes.data ?? []).map((row) => ({
      ...row,
      tags: Array.isArray(row.tags) ? row.tags : [],
    }));
    checkins = checkinsRes.data ?? [];
  } else if (ctx.mode === "demo") {
    const now = Date.now();
    sellers = [
      {
        id: "demo-seller-1",
        org_id: ctx.org.id,
        full_name: "Carlos Garza",
        initials: "CG",
        role_title: "Director Comercial",
        city: "San Pedro Garza García, NL",
        phone_pretty: "81 1234 5678",
        phone_e164: "+528112345678",
        whatsapp_number: "528112345678",
        email: "cgarza@chads.mx",
        catalog_url: "https://app.chads.mx",
        maps_url: "https://maps.google.com/?q=San+Pedro+Garza+Garcia+NL",
        note_title: "Atención personalizada:",
        note_text: "Especialista en cuentas corporativas B2B.",
        active: true,
        has_pin: true,
        created_at: new Date(now - 86400000 * 10).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "demo-seller-2",
        org_id: ctx.org.id,
        full_name: "Ana Sofía Treviño",
        initials: "AT",
        role_title: "Ejecutiva Senior",
        city: "Monterrey, NL",
        phone_pretty: "81 2468 9012",
        phone_e164: "+528124689012",
        whatsapp_number: "528124689012",
        email: "atrevino@chads.mx",
        catalog_url: "https://app.chads.mx",
        maps_url: "https://maps.google.com/?q=Monterrey+NL",
        note_title: "Asesoría directa:",
        note_text: "Cotizaciones a la medida y demos presenciales.",
        active: true,
        has_pin: true,
        created_at: new Date(now - 86400000 * 6).toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    cards = [
      {
        id: "demo-card-1",
        org_id: ctx.org.id,
        tag_code: "demo",
        seller_id: "demo-seller-1",
        status: "active",
        expo_mode_default: false,
        active_event_name: "Expo Manufactura - Cintermex",
        active_event_checkin_at: new Date(now - 3600000 * 2).toISOString(),
        created_at: new Date(now - 86400000 * 10).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "demo-card-2",
        org_id: ctx.org.id,
        tag_code: "TM-002",
        seller_id: "demo-seller-2",
        status: "active",
        expo_mode_default: true,
        active_event_name: null,
        active_event_checkin_at: null,
        created_at: new Date(now - 86400000 * 5).toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    leads = [
      {
        id: "demo-team-lead-1",
        org_id: ctx.org.id,
        profile_id: null,
        team_card_id: "demo-card-1",
        seller_id: "demo-seller-1",
        full_name: "Ing. Alejandro Villarreal",
        email: "avillarreal@maquinadosnorte.mx",
        phone: "+528115439820",
        company: "Maquinados del Norte S.A.",
        prospect_role: "Gerente de Compras",
        interest: "Cotización",
        active_event_name: "Expo Manufactura - Cintermex",
        notes: "Capturado con Escáner OCR de tarjeta de papel.",
        stage: "new",
        source: "paper_scan",
        next_followup_at: null,
        tags: ["Evento", "Escáner OCR"],
        deal_value: 28000,
        created_at: new Date(now - 3600000).toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    checkins = [
      {
        id: "demo-checkin-1",
        org_id: ctx.org.id,
        card_id: "demo-card-1",
        seller_id: "demo-seller-1",
        event_name: "Expo Manufactura - Cintermex",
        lat: 25.6785,
        lng: -100.2839,
        accuracy_m: 18,
        created_at: new Date(now - 3600000 * 2).toISOString(),
      },
    ];
  }

  return (
    <TeamDashboardClient
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
      idDomain={ctx.idDomain}
      unlocked={unlocked}
      initialSellers={sellers}
      initialCards={cards}
      initialLeads={leads}
      initialCheckins={checkins}
    />
  );
}
