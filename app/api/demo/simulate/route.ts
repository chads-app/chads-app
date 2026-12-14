import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { PLAN_TIERS, type PlanTier } from "@/lib/plans/entitlements";
import type { NfcCardFinish, NfcDeviceType } from "@/lib/types/database";
import {
  isChadsDomainEmail,
  resolveDemoOrgIdForStaff,
} from "@/lib/demo/sales-rep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SimulatePayload {
  action?: "acquire_order" | "tap_and_lead" | "omni_sale";
  planTier?: PlanTier;
  deviceType?: NfcDeviceType;
  cardFinish?: NfcCardFinish;
  quantity?: number;
  personalized?: boolean;
  ecommercePlatform?: "shopify" | "tiendanube";
  companyName?: string;
}

const LIVE_LEAD_NAMES = [
  { name: "Andrés Elizondo", company: "Grupo Albor", role: "Director de Compras", deal: 32500 },
  { name: "Lucía Castellanos", company: "Studio Kova", role: "Gerente General", deal: 24900 },
  { name: "Sebastián Orozco", company: "Logística del Norte", role: "Head of Operations", deal: 51000 },
  { name: "Daniela Quintanilla", company: "Vanguardia MX", role: "VP Comercial", deal: 38000 },
];

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as SimulatePayload | null;
    if (!body?.action) {
      return NextResponse.json({ error: "Acción requerida." }, { status: 400 });
    }

    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
      Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (!hasSupabase) {
      return NextResponse.json({
        ok: true,
        orderNumber: `DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
        message: "Simulación ejecutada en modo local.",
      });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    if (!isChadsDomainEmail(user.email)) {
      return NextResponse.json(
        { error: "Simulación disponible únicamente para el equipo comercial @chads.mx." },
        { status: 403 }
      );
    }

    const orgId = await resolveDemoOrgIdForStaff(user.id);
    if (!orgId) {
      return NextResponse.json({ error: "Organización demo no encontrada." }, { status: 404 });
    }

    const admin = getSupabaseAdmin();

    // 1. SIMULATE FULL ACQUISITION & HARDWARE PROVISIONING
    if (body.action === "acquire_order") {
      const nextPlan: PlanTier = PLAN_TIERS.includes(body.planTier as PlanTier)
        ? (body.planTier as PlanTier)
        : "solo";
      const deviceType: NfcDeviceType =
        body.deviceType && ["card", "keychain", "totem", "sticker"].includes(body.deviceType)
          ? body.deviceType
          : "card";
      const cardFinish: NfcCardFinish =
        body.cardFinish && ["matte_black", "chads_orange", "frost_white"].includes(body.cardFinish)
          ? body.cardFinish
          : "matte_black";

      await admin
        .from("organizations")
        .update({ plan_tier: nextPlan })
        .eq("id", orgId);

      // Update primary NFC tag finish/device type so "Tarjetas NFC" immediately reflects the purchase
      const { data: firstTag } = await admin
        .from("nfc_tags")
        .select("id, tag_code")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (firstTag) {
        await admin
          .from("nfc_tags")
          .update({
            device_type: deviceType,
            card_finish: cardFinish,
            is_active: true,
          })
          .eq("id", firstTag.id);
      }

      const orderNumber = `DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
      return NextResponse.json({
        ok: true,
        orderNumber,
        planTier: nextPlan,
        tagCode: firstTag?.tag_code ?? "CHD-1001",
        message: `Pedido simulado ${orderNumber} activado en tu cuenta demo.`,
      });
    }

    // 2. SIMULATE LIVE NFC TAP + INCOMING CRM LEAD
    if (body.action === "tap_and_lead") {
      const [tagRes, profileRes, sellerRes, cardRes] = await Promise.all([
        admin
          .from("nfc_tags")
          .select("id, store_id, tag_code")
          .eq("org_id", orgId)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
        admin
          .from("digital_profiles")
          .select("id, company_name")
          .eq("org_id", orgId)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
        admin
          .from("team_sellers")
          .select("id, full_name")
          .eq("org_id", orgId)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
        admin
          .from("team_cards")
          .select("id")
          .eq("org_id", orgId)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);

      const sample = LIVE_LEAD_NAMES[Math.floor(Math.random() * LIVE_LEAD_NAMES.length)];
      const randSuffix = Math.floor(100 + Math.random() * 900);

      if (tagRes.data) {
        await admin.from("tap_events").insert({
          tag_id: tagRes.data.id,
          org_id: orgId,
          store_id: tagRes.data.store_id,
          chads_pid: `pid_demo_${Date.now()}`,
          claim_code: `DM${randSuffix}`,
          is_verified_tap: true,
          chip_counter: randSuffix,
          device_os: Math.random() > 0.4 ? "ios" : "android",
          user_agent_hash: `demo_ua_${randSuffix}`,
        });
      }

      await admin.from("crm_leads").insert({
        org_id: orgId,
        profile_id: profileRes.data?.id ?? null,
        team_card_id: cardRes.data?.id ?? null,
        seller_id: sellerRes.data?.id ?? null,
        full_name: sample.name,
        email: `${sample.name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 12)}${randSuffix}@prospecto.mx`,
        phone: `+52 81 4${randSuffix} 8820`,
        company: sample.company,
        prospect_role: sample.role,
        interest: "Interacción NFC en vivo",
        active_event_name: "Demo en Vivo",
        notes: `Nuevo toque NFC registrado en tiempo real para ${body.companyName || profileRes.data?.company_name || "tu negocio"}. Listo para seguimiento por WhatsApp.`,
        stage: "new",
        source: "nfc_card",
        next_followup_at: new Date(Date.now() + 1000 * 60 * 60 * 2).toISOString(),
        tags: ["En vivo", "NFC"],
        deal_value: sample.deal,
      });

      return NextResponse.json({
        ok: true,
        message: `Toque NFC + nuevo lead (${sample.name} · ${sample.company}) registrados en vivo.`,
      });
    }

    // 3. SIMULATE LIVE OMNI CHAD ATTRIBUTED E-COMMERCE SALE
    if (body.action === "omni_sale") {
      const { data: tag } = await admin
        .from("nfc_tags")
        .select("id, store_id, tag_code, staff_name")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!tag) {
        return NextResponse.json(
          { error: "No hay tags NFC configurados para simular una venta Omni." },
          { status: 400 }
        );
      }

      const pid = `pid_omni_${Date.now()}`;
      const orderNum = `#${Math.floor(10000 + Math.random() * 89999)}`;
      const amount = [1890, 2450, 3290, 4650][Math.floor(Math.random() * 4)];
      const commission = Math.round(amount * 0.05 * 100) / 100;
      const platform = body.ecommercePlatform === "tiendanube" ? "tiendanube" : "shopify";

      const { data: tap } = await admin
        .from("tap_events")
        .insert({
          tag_id: tag.id,
          org_id: orgId,
          store_id: tag.store_id,
          chads_pid: pid,
          claim_code: `OM${Math.floor(100 + Math.random() * 899)}`,
          is_verified_tap: true,
          chip_counter: Math.floor(10 + Math.random() * 900),
          device_os: "ios",
          user_agent_hash: `omni_demo_${Date.now()}`,
        })
        .select("id")
        .single();

      await admin.from("identity_graph").insert({
        org_id: orgId,
        chads_pid: pid,
        email: `cliente.${Date.now().toString().slice(-4)}@comprador.mx`,
        phone: "+528133009911",
        source: "whatsapp_bridge",
      });

      if (tap) {
        await admin.from("attributed_conversions").insert({
          org_id: orgId,
          store_id: tag.store_id,
          tag_id: tag.id,
          tap_event_id: tap.id,
          external_order_id: orderNum,
          platform,
          order_total: amount,
          currency: "MXN",
          staff_commission: commission,
          customer_identifier: `cliente.${Date.now().toString().slice(-4)}@comprador.mx`,
          time_to_convert_hours: 1.5,
        });
      }

      return NextResponse.json({
        ok: true,
        message: `Venta atribuida ${orderNum} por $${amount.toLocaleString("es-MX")} MXN (${platform === "tiendanube" ? "Tiendanube" : "Shopify"}) acreditada a ${tag.staff_name ?? tag.tag_code}.`,
      });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (error) {
    console.error("[api/demo/simulate] Error:", error);
    return NextResponse.json(
      { error: "No pudimos ejecutar la simulación en vivo." },
      { status: 500 }
    );
  }
}
