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
import type { TeamSellerRow } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ seller_id: string }>;
}

interface PatchSellerBody {
  full_name?: string;
  role_title?: string;
  city?: string;
  phone_pretty?: string;
  whatsapp_number?: string;
  email?: string | null;
  catalog_url?: string | null;
  maps_url?: string | null;
  note_title?: string;
  note_text?: string;
  pin?: string;
  active?: boolean;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { seller_id: sellerId } = await context.params;
  if (!isValidUuid(sellerId)) {
    return NextResponse.json({ error: "seller_id inválido." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as PatchSellerBody | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const updates: Partial<TeamSellerRow> = {};

  if (body.full_name !== undefined) {
    const clean = sanitizeCell(body.full_name, 100);
    if (clean.length < 2) {
      return NextResponse.json({ error: "Nombre inválido." }, { status: 400 });
    }
    updates.full_name = clean;
    const parts = clean.split(/\s+/).filter(Boolean);
    updates.initials =
      parts.length > 1
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : clean.slice(0, 2).toUpperCase();
  }

  if (body.role_title !== undefined) {
    const clean = sanitizeCell(body.role_title, 100);
    if (clean.length < 2) {
      return NextResponse.json({ error: "Puesto inválido." }, { status: 400 });
    }
    updates.role_title = clean;
  }

  if (body.city !== undefined) {
    updates.city = sanitizeCell(body.city, 100) || "Monterrey, NL";
  }

  if (body.phone_pretty !== undefined) {
    updates.phone_pretty = sanitizeCell(body.phone_pretty, 24);
  }

  if (body.whatsapp_number !== undefined) {
    const digits = formatMexicoWhatsApp(body.whatsapp_number);
    if (digits.length < 10 || digits.length > 15) {
      return NextResponse.json({ error: "WhatsApp inválido." }, { status: 400 });
    }
    updates.whatsapp_number = digits;
    updates.phone_e164 = `+${digits}`;
  }

  if (body.email !== undefined) {
    updates.email = body.email ? sanitizeCell(body.email, 120) : null;
  }

  if (body.catalog_url !== undefined) {
    updates.catalog_url = getSafeHref(body.catalog_url, null);
  }

  if (body.maps_url !== undefined) {
    updates.maps_url = getSafeHref(body.maps_url, null);
  }

  if (body.note_title !== undefined) {
    updates.note_title = sanitizeCell(body.note_title, 60) || "Atención personalizada:";
  }

  if (body.note_text !== undefined) {
    updates.note_text = sanitizeCell(body.note_text, 280);
  }

  if (typeof body.active === "boolean") {
    updates.active = body.active;
  }

  if (body.pin !== undefined && body.pin.trim() !== "") {
    const cleanPin = body.pin.trim();
    if (!/^[0-9A-Za-z]{4,16}$/.test(cleanPin)) {
      return NextResponse.json(
        { error: "El PIN debe tener entre 4 y 16 caracteres alfanuméricos." },
        { status: 400 }
      );
    }
    updates.pin_hash = hashSellerPin(cleanPin);
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Sin cambios para guardar." }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from("team_sellers")
    .update(updates)
    .eq("id", sellerId)
    .select(
      "id, org_id, full_name, initials, role_title, city, phone_pretty, phone_e164, whatsapp_number, email, catalog_url, maps_url, note_title, note_text, active, created_at, updated_at, pin_hash"
    )
    .maybeSingle();

  if (error || !updated) {
    metric("team.seller.updated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "No se pudo actualizar el vendedor." },
      { status: error?.code === "42501" ? 403 : 404 }
    );
  }

  const { pin_hash, ...safeSeller } = updated;
  metric("team.seller.updated", 1, { outcome: "success" });
  return NextResponse.json({
    ok: true,
    seller: { ...safeSeller, has_pin: Boolean(pin_hash) },
  });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { seller_id: sellerId } = await context.params;
  if (!isValidUuid(sellerId)) {
    return NextResponse.json({ error: "seller_id inválido." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { error } = await supabase
    .from("team_sellers")
    .delete()
    .eq("id", sellerId);

  if (error) {
    metric("team.seller.deleted", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "No se pudo eliminar el vendedor." },
      { status: error.code === "42501" ? 403 : 500 }
    );
  }

  metric("team.seller.deleted", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, deleted_id: sellerId });
}
