import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  formatMexicoWhatsApp,
  sanitizeCell,
} from "@/lib/security/sanitize";
import type { CrmLeadSource } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PAYLOAD_BYTES = 4096;
const TAG_CODE_REGEX = /^[A-Za-z0-9_-]{2,24}$/;

interface TeamLeadBody {
  tagCode?: string;
  prospectName?: string;
  prospectWhatsapp?: string;
  prospectCompany?: string;
  prospectRole?: string;
  prospectEmail?: string;
  interest?: string;
  source?: string;
  activeEventName?: string;
  website?: string; // honeypot
}

function mapSource(raw: string | undefined): CrmLeadSource {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("expo")) return "team_expo";
  if (s.includes("papel") || s.includes("scan") || s.includes("ocr")) {
    return "paper_scan";
  }
  return "team_nfc";
}

/**
 * Public + Seller Scanner Lead Capture for Chad Teams (`POST /api/team/leads`)
 * Always derives org_id & seller_id server-side from active team_cards.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_PAYLOAD_BYTES) {
      metric("team.lead.captured", 1, { outcome: "payload_too_large" });
      return NextResponse.json(
        { error: "Payload demasiado grande." },
        { status: 413 }
      );
    }

    let body: TeamLeadBody | null = null;
    try {
      body = JSON.parse(rawText) as TeamLeadBody;
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    // Silent honeypot defense against spam bots
    if (body.website && body.website.trim().length > 0) {
      await supabase.from("security_audit_logs").insert({
        org_id: null,
        card_id: null,
        event_code: "SPAM_HONEYPOT",
        detail: "Bot trapped on /api/team/leads honeypot field.",
      });
      metric("team.lead.captured", 1, { outcome: "honeypot" });
      return NextResponse.json({ ok: true });
    }

    const tagCode = sanitizeCell(body.tagCode, 24);
    if (!TAG_CODE_REGEX.test(tagCode)) {
      return NextResponse.json(
        { error: "Código de tarjeta inválido." },
        { status: 400 }
      );
    }

    const prospectName = sanitizeCell(body.prospectName, 100);
    const waDigits = formatMexicoWhatsApp(body.prospectWhatsapp);
    if (prospectName.length < 2) {
      return NextResponse.json(
        { error: "Ingresa tu nombre completo." },
        { status: 400 }
      );
    }
    if (waDigits.length < 10 || waDigits.length > 15) {
      return NextResponse.json(
        { error: "Ingresa un WhatsApp válido de 10 dígitos." },
        { status: 400 }
      );
    }

    // Resolve card + active seller strictly from DB
    const { data: card } = await supabase
      .from("team_cards")
      .select("id, org_id, tag_code, seller_id, status, active_event_name")
      .ilike("tag_code", tagCode)
      .eq("status", "active")
      .maybeSingle();

    if (!card || !card.seller_id) {
      metric("team.lead.captured", 1, { outcome: "card_not_found" });
      return NextResponse.json(
        { error: "Tarjeta no encontrada o inactiva." },
        { status: 404 }
      );
    }

    const { data: seller } = await supabase
      .from("team_sellers")
      .select("id, full_name, whatsapp_number, active")
      .eq("id", card.seller_id)
      .eq("active", true)
      .maybeSingle();

    if (!seller) {
      return NextResponse.json(
        { error: "Asesor no disponible para esta tarjeta." },
        { status: 404 }
      );
    }

    const prospectCompany = sanitizeCell(body.prospectCompany, 120) || null;
    const prospectRole = sanitizeCell(body.prospectRole, 100) || null;
    const prospectEmail = sanitizeCell(body.prospectEmail, 120) || null;
    const interest = sanitizeCell(body.interest, 160) || "Información";
    const source = mapSource(body.source);

    const requestedEvent = sanitizeCell(body.activeEventName, 120);
    const activeEventName =
      requestedEvent && requestedEvent.toLowerCase() !== "general"
        ? requestedEvent
        : card.active_event_name?.trim() || "General";

    const notesParts: string[] = [];
    if (interest) notesParts.push(`Interés: ${interest}`);
    if (prospectRole) notesParts.push(`Puesto: ${prospectRole}`);
    if (activeEventName !== "General") {
      notesParts.push(`Evento: ${activeEventName}`);
    }

    const tags: string[] = [];
    if (activeEventName !== "General") tags.push("Evento");
    if (source === "paper_scan") tags.push("Escáner OCR");
    if (interest.toLowerCase().includes("cotiz")) tags.push("Cotización");

    const { data: lead, error: insertError } = await supabase
      .from("crm_leads")
      .insert({
        org_id: card.org_id,
        team_card_id: card.id,
        seller_id: seller.id,
        full_name: prospectName,
        phone: `+${waDigits}`,
        email: prospectEmail,
        company: prospectCompany,
        prospect_role: prospectRole,
        interest,
        active_event_name: activeEventName,
        notes: notesParts.join(" · ") || null,
        tags,
        stage: "new",
        source,
      })
      .select("id, created_at")
      .single();

    if (insertError || !lead) {
      console.error("[api/team/leads] Insert error:", insertError?.message);
      metric("team.lead.captured", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo registrar tu solicitud." },
        { status: 500 }
      );
    }

    const sellerFirstName = seller.full_name.split(/\s+/)[0] || seller.full_name;
    const waText =
      source === "paper_scan"
        ? `¡Hola ${prospectName.split(/\s+/)[0]}! Un gusto saludarte${
            activeEventName !== "General" ? ` en ${activeEventName}` : ""
          }. Soy ${seller.full_name}, te comparto mi tarjeta digital:`
        : `Hola ${sellerFirstName}, soy ${prospectName}${
            prospectCompany ? ` de ${prospectCompany}` : ""
          }. Te dejé mis datos desde tu tarjeta Chads (${interest}).`;

    const targetDigits =
      source === "paper_scan"
        ? waDigits
        : formatMexicoWhatsApp(seller.whatsapp_number);

    const whatsappUrl = `https://wa.me/${targetDigits}?text=${encodeURIComponent(waText)}`;

    metric("team.lead.captured", 1, { outcome: "success", source });
    return NextResponse.json(
      {
        ok: true,
        leadId: lead.id,
        activeEventName,
        whatsappUrl,
        createdAt: lead.created_at,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/team/leads] Unexpected error:", error);
    metric("team.lead.captured", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al guardar tus datos." },
      { status: 500 }
    );
  } finally {
    metric("team.lead.duration_ms", performance.now() - startedAt);
  }
}
