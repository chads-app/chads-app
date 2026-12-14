import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { normalizeEmail, normalizePhone } from "@/lib/identity/normalize";
import { hasPlanFeature, normalizePlanTier } from "@/lib/plans/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ handle: string }>;
}

interface LeadCaptureBody {
  full_name?: string;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
  source?: "nfc_card" | "digital_card";
}

/**
 * Public Lead Exchange Endpoint (`POST /api/profiles/[handle]/lead`)
 * Captures a prospect's contact details into the card owner's Mini CRM (`crm_leads`).
 * Strictly gated by the org's `miniCrm` plan entitlement (Chad Solo / Teams / Omni).
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();

  try {
    const { handle: rawHandle } = await context.params;
    const handle = rawHandle.trim().toLowerCase();

    const body = (await request.json().catch(() => null)) as LeadCaptureBody | null;
    if (!body || !body.full_name?.trim()) {
      return NextResponse.json(
        { error: "Ingresa tu nombre para compartir tu contacto." },
        { status: 400 }
      );
    }

    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);
    if (!email && !phone) {
      return NextResponse.json(
        { error: "Ingresa al menos tu teléfono o correo electrónico." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase
      .from("digital_profiles")
      .select("id, org_id, lead_capture_enabled, is_public")
      .eq("handle", handle)
      .eq("is_public", true)
      .maybeSingle();

    if (!profile || !profile.lead_capture_enabled) {
      metric("crm.lead.captured", 1, { outcome: "unavailable" });
      return NextResponse.json(
        { error: "Este perfil no tiene activa la captura de contactos." },
        { status: 404 }
      );
    }

    const { data: org } = await supabase
      .from("organizations")
      .select("plan_tier")
      .eq("id", profile.org_id)
      .single();

    const planTier = normalizePlanTier(org?.plan_tier);
    if (!hasPlanFeature(planTier, "miniCrm")) {
      metric("crm.lead.captured", 1, { outcome: "plan_locked" });
      return NextResponse.json(
        { error: "El Mini CRM requiere Chad Solo o superior." },
        { status: 403 }
      );
    }

    const source = body.source === "nfc_card" ? "nfc_card" : "digital_card";

    const { data: lead, error } = await supabase
      .from("crm_leads")
      .insert({
        org_id: profile.org_id,
        profile_id: profile.id,
        full_name: body.full_name.trim().slice(0, 120),
        email,
        phone,
        company: body.company?.trim().slice(0, 100) || null,
        notes: body.notes?.trim().slice(0, 500) || null,
        stage: "new",
        source,
      })
      .select("id")
      .single();

    if (error || !lead) {
      metric("crm.lead.captured", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo guardar tu contacto. Intenta nuevamente." },
        { status: 500 }
      );
    }

    metric("crm.lead.captured", 1, { outcome: "success", source });
    return NextResponse.json({ ok: true, lead_id: lead.id }, { status: 201 });
  } catch (error) {
    console.error("[api/profiles/lead] Error:", error);
    metric("crm.lead.captured", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al enviar tus datos." },
      { status: 500 }
    );
  } finally {
    metric("crm.lead.duration_ms", performance.now() - startedAt);
  }
}
