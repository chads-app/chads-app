import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import {
  formatMexicoWhatsApp,
  getSafeHref,
  sanitizeCell,
} from "@/lib/security/sanitize";
import { hashSellerPin } from "@/lib/security/seller-auth";
import { hasPlanFeature, normalizePlanTier } from "@/lib/plans/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateSellerBody {
  org_id?: string;
  full_name?: string;
  role_title?: string;
  city?: string;
  phone_pretty?: string;
  whatsapp_number?: string;
  email?: string;
  catalog_url?: string;
  maps_url?: string;
  note_title?: string;
  note_text?: string;
  pin?: string;
}

function buildInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const orgId = request.nextUrl.searchParams.get("org_id");
  const base = supabase
    .from("team_sellers")
    .select(
      "id, org_id, full_name, initials, role_title, city, phone_pretty, phone_e164, whatsapp_number, email, catalog_url, maps_url, note_title, note_text, active, created_at, updated_at, pin_hash"
    )
    .order("created_at", { ascending: false });

  const { data, error } = isValidUuid(orgId)
    ? await base.eq("org_id", orgId)
    : await base;

  if (error) {
    return NextResponse.json(
      { error: "No se pudieron cargar los vendedores." },
      { status: 500 }
    );
  }

  const sellers = (data ?? []).map(({ pin_hash, ...rest }) => ({
    ...rest,
    has_pin: Boolean(pin_hash),
  }));

  return NextResponse.json({ ok: true, sellers });
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as CreateSellerBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      return NextResponse.json({ error: "org_id válido requerido." }, { status: 400 });
    }

    const { data: org } = await supabase
      .from("organizations")
      .select("plan_tier")
      .eq("id", body.org_id)
      .maybeSingle();

    if (!org || !hasPlanFeature(normalizePlanTier(org.plan_tier), "teamsSuite")) {
      metric("team.seller.created", 1, { outcome: "plan_locked" });
      return NextResponse.json(
        { error: "La gestión de vendedores requiere plan Chad Teams o Chads Enterprise." },
        { status: 403 }
      );
    }

    const fullName = sanitizeCell(body.full_name, 100);
    const roleTitle = sanitizeCell(body.role_title, 100);
    const phonePretty = sanitizeCell(body.phone_pretty, 24);
    const waDigits = formatMexicoWhatsApp(body.whatsapp_number || phonePretty);

    if (fullName.length < 2 || roleTitle.length < 2 || waDigits.length < 10 || waDigits.length > 15) {
      return NextResponse.json(
        {
          error:
            "Nombre, puesto y WhatsApp válido (10 a 15 dígitos) son requeridos.",
        },
        { status: 400 }
      );
    }

    let pinHash: string | null = null;
    if (body.pin !== undefined && body.pin.trim() !== "") {
      const cleanPin = body.pin.trim();
      if (!/^[0-9A-Za-z]{4,16}$/.test(cleanPin)) {
        return NextResponse.json(
          { error: "El PIN debe tener entre 4 y 16 caracteres alfanuméricos." },
          { status: 400 }
        );
      }
      pinHash = hashSellerPin(cleanPin);
    }

    const { data: seller, error } = await supabase
      .from("team_sellers")
      .insert({
        org_id: body.org_id,
        full_name: fullName,
        initials: buildInitials(fullName),
        role_title: roleTitle,
        city: sanitizeCell(body.city, 100) || "Monterrey, NL",
        phone_pretty: phonePretty || waDigits,
        phone_e164: `+${waDigits}`,
        whatsapp_number: waDigits,
        email: sanitizeCell(body.email, 120) || null,
        catalog_url: getSafeHref(body.catalog_url, null),
        maps_url: getSafeHref(body.maps_url, null),
        note_title: sanitizeCell(body.note_title, 60) || "Atención personalizada:",
        note_text: sanitizeCell(body.note_text, 280),
        pin_hash: pinHash,
        active: true,
      })
      .select(
        "id, org_id, full_name, initials, role_title, city, phone_pretty, phone_e164, whatsapp_number, email, catalog_url, maps_url, note_title, note_text, active, created_at, updated_at"
      )
      .single();

    if (error || !seller) {
      metric("team.seller.created", 1, {
        outcome: error?.code === "42501" ? "forbidden" : "db_error",
      });
      return NextResponse.json(
        {
          error:
            error?.code === "42501"
              ? "Solo administradores u owners pueden dar de alta vendedores."
              : "No se pudo crear el vendedor.",
        },
        { status: error?.code === "42501" ? 403 : 500 }
      );
    }

    metric("team.seller.created", 1, { outcome: "success" });
    return NextResponse.json(
      { ok: true, seller: { ...seller, has_pin: Boolean(pinHash) } },
      { status: 201 }
    );
  } finally {
    metric("team.seller.create.duration_ms", performance.now() - startedAt);
  }
}
