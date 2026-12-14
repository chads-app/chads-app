import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { hasPlanFeature } from "@/lib/plans/entitlements";
import type {
  CrmActivityRow,
  CrmLeadRow,
  ProfileBookingRow,
} from "@/lib/types/database";
import { CrmClient } from "./crm-client";

export const dynamic = "force-dynamic";

export default async function DashboardCrmPage() {
  const ctx = await requireOrgContext("/dashboard/crm");
  const unlocked = hasPlanFeature(ctx.org.planTier, "miniCrm");

  let leads: CrmLeadRow[] = [];
  let activities: CrmActivityRow[] = [];
  let bookings: ProfileBookingRow[] = [];
  let profileUrl = `https://${ctx.idDomain}/u/${ctx.org.slug}`;
  let senderName = ctx.org.name;

  if (ctx.mode === "live" && unlocked) {
    const supabase = await createSupabaseServerClient();
    const [leadsRes, activitiesRes, bookingsRes, profileRes] =
      await Promise.all([
        supabase
          .from("crm_leads")
          .select("*")
          .eq("org_id", ctx.org.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("crm_activities")
          .select("*")
          .eq("org_id", ctx.org.id)
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("profile_bookings")
          .select("*")
          .eq("org_id", ctx.org.id)
          .order("start_at", { ascending: false })
          .limit(50),
        supabase
          .from("digital_profiles")
          .select("handle, display_name")
          .eq("org_id", ctx.org.id)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);

    leads = (leadsRes.data ?? []).map((row) => ({
      ...row,
      tags: Array.isArray(row.tags) ? row.tags : [],
    }));
    activities = activitiesRes.data ?? [];
    bookings = bookingsRes.data ?? [];

    if (profileRes.data) {
      profileUrl = `https://${ctx.idDomain}/u/${profileRes.data.handle}`;
      senderName = profileRes.data.display_name || ctx.org.name;
    }
  } else if (ctx.mode === "demo") {
    profileUrl = `https://${ctx.idDomain}/u/demo`;
    senderName = "Sofía Ramírez";
    const now = Date.now();
    const hr = 1000 * 60 * 60;
    leads = [
      {
        id: "demo-lead-1",
        org_id: ctx.org.id,
        profile_id: null,
        team_card_id: null,
        seller_id: null,
        full_name: "Carlos Méndez",
        email: "carlos@cafelocal.mx",
        phone: "+525511223344",
        company: "Café Local CDMX",
        prospect_role: "Director General",
        interest: "Cotización",
        active_event_name: "General",
        notes: "Interesado en 50 tarjetas NFC para sus baristas.",
        stage: "followup",
        source: "nfc_card",
        next_followup_at: new Date(now + 3 * hr).toISOString(),
        tags: ["VIP", "Cotización"],
        deal_value: 14500,
        created_at: new Date(now - 2 * hr).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: "demo-lead-2",
        org_id: ctx.org.id,
        profile_id: null,
        team_card_id: null,
        seller_id: null,
        full_name: "Mariana Torres",
        email: "mariana@studioforma.mx",
        phone: "+528112345678",
        company: "Studio Forma",
        prospect_role: "Gerente Comercial",
        interest: "Información",
        active_event_name: "Expo Monterrey",
        notes: "Escaneó tarjeta en evento de Monterrey.",
        stage: "new",
        source: "digital_card",
        next_followup_at: new Date(now + 24 * hr).toISOString(),
        tags: ["Evento"],
        deal_value: 6800,
        created_at: new Date(now - 4 * hr).toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    activities = [
      {
        id: "demo-act-1",
        org_id: ctx.org.id,
        lead_id: "demo-lead-1",
        activity_type: "call",
        title: "Llamada inicial con Carlos Méndez",
        body: "Solicitó propuesta con personalización para 50 tarjetas.",
        due_at: null,
        completed: true,
        completed_at: new Date(now - hr).toISOString(),
        created_by_email: ctx.userEmail,
        created_at: new Date(now - hr).toISOString(),
        updated_at: new Date(now - hr).toISOString(),
      },
      {
        id: "demo-act-2",
        org_id: ctx.org.id,
        lead_id: "demo-lead-1",
        activity_type: "task",
        title: "Enviar cotización formal con envío incluido",
        body: "Confirmar acabado Negro Mate y logo en vector.",
        due_at: new Date(now + 4 * hr).toISOString(),
        completed: false,
        completed_at: null,
        created_by_email: ctx.userEmail,
        created_at: new Date(now - 30 * 60 * 1000).toISOString(),
        updated_at: new Date(now - 30 * 60 * 1000).toISOString(),
      },
    ];
  }

  return (
    <CrmClient
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
      unlocked={unlocked}
      profileUrl={profileUrl}
      senderName={senderName}
      initialLeads={leads}
      initialActivities={activities}
      initialBookings={bookings}
    />
  );
}
