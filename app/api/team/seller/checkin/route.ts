import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeCell } from "@/lib/security/sanitize";
import {
  SELLER_COOKIE_NAME,
  verifySellerSession,
} from "@/lib/security/seller-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PAYLOAD_BYTES = 4096;

interface CheckinBody {
  tagCode?: string;
  action?: "checkin" | "clear";
  eventName?: string;
  lat?: number | null;
  lng?: number | null;
  accuracyM?: number | null;
}

/**
 * Seller GPS Event Check-in (`POST /api/team/seller/checkin`)
 * Tags subsequent NFC/Expo/OCR leads automatically with the active event/expo.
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

    let body: CheckinBody | null = null;
    try {
      body = JSON.parse(rawText) as CheckinBody;
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const session = verifySellerSession(
      request.cookies.get(SELLER_COOKIE_NAME)?.value
    );
    if (!session) {
      metric("team.seller.checkin", 1, { outcome: "unauthorized" });
      return NextResponse.json(
        { error: "Sesión de vendedor expirada. Ingresa tu PIN nuevamente." },
        { status: 401 }
      );
    }

    const requestedTag = sanitizeCell(body?.tagCode, 24);
    if (
      requestedTag &&
      requestedTag.toLowerCase() !== session.tagCode.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "La sesión de PIN no corresponde a esta tarjeta." },
        { status: 403 }
      );
    }

    const supabase = getSupabaseAdmin();

    // Clear active event mode
    if (body?.action === "clear") {
      await supabase
        .from("team_cards")
        .update({
          active_event_name: null,
          active_event_checkin_at: null,
        })
        .eq("id", session.cardId);

      revalidatePath(`/c/${session.tagCode}`);
      metric("team.seller.checkin", 1, { outcome: "cleared" });
      return NextResponse.json({
        ok: true,
        tagCode: session.tagCode,
        activeEventName: null,
      });
    }

    const eventName = sanitizeCell(body?.eventName, 120);
    if (eventName.length < 2) {
      return NextResponse.json(
        { error: "Escribe el nombre del evento o sede (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }

    let lat: number | null = null;
    let lng: number | null = null;
    let accuracyM: number | null = null;

    if (body?.lat !== null && body?.lat !== undefined) {
      const n = Number(body.lat);
      if (Number.isFinite(n) && n >= -90 && n <= 90) {
        lat = Math.round(n * 10000) / 10000;
      }
    }
    if (body?.lng !== null && body?.lng !== undefined) {
      const n = Number(body.lng);
      if (Number.isFinite(n) && n >= -180 && n <= 180) {
        lng = Math.round(n * 10000) / 10000;
      }
    }
    if (body?.accuracyM !== null && body?.accuracyM !== undefined) {
      const n = Math.round(Number(body.accuracyM));
      if (Number.isFinite(n) && n >= 0 && n <= 50000) {
        accuracyM = n;
      }
    }

    const nowIso = new Date().toISOString();
    const [checkinRes, cardRes] = await Promise.all([
      supabase
        .from("team_checkins")
        .insert({
          org_id: session.orgId,
          card_id: session.cardId,
          seller_id: session.sellerId,
          event_name: eventName,
          lat,
          lng,
          accuracy_m: accuracyM,
        })
        .select("id, created_at")
        .single(),
      supabase
        .from("team_cards")
        .update({
          active_event_name: eventName,
          active_event_checkin_at: nowIso,
        })
        .eq("id", session.cardId),
    ]);

    if (checkinRes.error || cardRes.error || !checkinRes.data) {
      metric("team.seller.checkin", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo registrar el check-in del evento." },
        { status: 500 }
      );
    }

    revalidatePath(`/c/${session.tagCode}`);
    metric("team.seller.checkin", 1, { outcome: "success" });

    return NextResponse.json({
      ok: true,
      checkinId: checkinRes.data.id,
      tagCode: session.tagCode,
      activeEventName: eventName,
      timestamp: checkinRes.data.created_at,
    });
  } finally {
    metric("team.seller.checkin.duration_ms", performance.now() - startedAt);
  }
}
