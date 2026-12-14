import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeCell } from "@/lib/security/sanitize";
import {
  SELLER_COOKIE_NAME,
  SELLER_SESSION_TTL_SECONDS,
  signSellerSession,
  verifySellerPin,
} from "@/lib/security/seller-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PAYLOAD_BYTES = 1024;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

interface PinVerifyBody {
  tagCode?: string;
  pin?: string;
}

/**
 * Seller Field Panel PIN Verification (`POST /api/team/seller/pin-verify`)
 * - Constant-time scrypt check against team_sellers.pin_hash
 * - 5 failed attempts / 15-minute lockout tracked in security_audit_logs
 * - Issues HttpOnly; Secure; SameSite=Strict signed cookie (TTL 8h)
 * - NEVER logs plaintext PIN values
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const rawText = await request.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { error: "Payload demasiado grande." },
        { status: 413 }
      );
    }

    let body: PinVerifyBody | null = null;
    try {
      body = JSON.parse(rawText) as PinVerifyBody;
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const tagCode = sanitizeCell(body?.tagCode, 24);
    const pin = (body?.pin ?? "").trim();

    if (!/^[A-Za-z0-9_-]{2,24}$/.test(tagCode) || pin.length < 4 || pin.length > 16) {
      return NextResponse.json(
        { error: "Ingresa un PIN válido (4 a 16 caracteres)." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();

    const { data: card } = await supabase
      .from("team_cards")
      .select("id, org_id, tag_code, seller_id, status, active_event_name")
      .ilike("tag_code", tagCode)
      .eq("status", "active")
      .maybeSingle();

    if (!card || !card.seller_id) {
      return NextResponse.json(
        { error: "Tarjeta no encontrada o inactiva." },
        { status: 404 }
      );
    }

    // Check recent failed PIN attempts for this card (15-min rolling window)
    const windowStart = new Date(Date.now() - LOCKOUT_WINDOW_MS).toISOString();
    const { count: recentFailures } = await supabase
      .from("security_audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("card_id", card.id)
      .eq("event_code", "PIN_INVALID")
      .gte("created_at", windowStart);

    if ((recentFailures ?? 0) >= MAX_FAILED_ATTEMPTS) {
      await supabase.from("security_audit_logs").insert({
        org_id: card.org_id,
        card_id: card.id,
        event_code: "PIN_LOCKOUT",
        detail: `Lockout triggered on card ${card.tag_code} after ${MAX_FAILED_ATTEMPTS} failed attempts.`,
      });
      metric("team.seller.pin_verify", 1, { outcome: "lockout" });
      return NextResponse.json(
        {
          error:
            "Demasiados intentos fallidos de PIN. Intenta nuevamente en 15 minutos.",
        },
        { status: 429 }
      );
    }

    const { data: seller } = await supabase
      .from("team_sellers")
      .select("id, full_name, pin_hash, active")
      .eq("id", card.seller_id)
      .eq("active", true)
      .maybeSingle();

    if (!seller || !seller.pin_hash || !verifySellerPin(pin, seller.pin_hash)) {
      await supabase.from("security_audit_logs").insert({
        org_id: card.org_id,
        card_id: card.id,
        event_code: "PIN_INVALID",
        detail: `Invalid seller PIN attempt on card ${card.tag_code}.`,
      });
      metric("team.seller.pin_verify", 1, { outcome: "invalid_pin" });
      return NextResponse.json(
        { error: "PIN de vendedor inválido." },
        { status: 401 }
      );
    }

    const { token, expiresAt } = signSellerSession({
      tagCode: card.tag_code,
      cardId: card.id,
      sellerId: seller.id,
      orgId: card.org_id,
    });

    const response = NextResponse.json({
      ok: true,
      expiresAt,
      activeEventName: card.active_event_name ?? null,
    });

    response.cookies.set(SELLER_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: SELLER_SESSION_TTL_SECONDS,
      path: "/",
    });

    metric("team.seller.pin_verify", 1, { outcome: "success" });
    return response;
  } finally {
    metric("team.seller.pin_verify.duration_ms", performance.now() - startedAt);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SELLER_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 0,
    path: "/",
  });
  return response;
}
