import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isValidUuid } from "@/lib/nfc/crypto";
import { normalizeEmail, normalizePhone } from "@/lib/identity/normalize";
import { upsertIdentityNode } from "@/lib/identity/upsert";
import type { IdentitySource } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

interface IdentityLinkBody {
  tap_id?: string;
  chads_pid?: string;
  org_id?: string;
  org_slug?: string;
  email?: string;
  phone?: string;
  source?: IdentitySource;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Identity Link Endpoint (`POST /api/identity/link`)
 *
 * Used by:
 *  - `/claim/[tap_id]` micro-landing (`source: "web_form"`)
 *  - `public/chads-pixel.js` embedded on Tiendanube / Shopify checkout (`source: "checkout_pixel"`)
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const body = (await request.json().catch(() => null)) as IdentityLinkBody | null;
    if (!body || typeof body !== "object") {
      metric("identity.linked", 1, { outcome: "invalid_json" });
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);
    if (!email && !phone) {
      metric("identity.linked", 1, { outcome: "missing_identifier" });
      return NextResponse.json(
        { error: "Ingresa un correo electrónico o teléfono WhatsApp válido." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const source: IdentitySource =
      body.source === "checkout_pixel" || body.source === "whatsapp_bridge"
        ? body.source
        : "web_form";

    const supabase = getSupabaseAdmin();
    let orgId: string | null = isValidUuid(body.org_id) ? body.org_id : null;
    let chadsPid: string | null = isValidUuid(body.chads_pid)
      ? body.chads_pid
      : isValidUuid(request.cookies.get("chads_pid")?.value)
        ? request.cookies.get("chads_pid")!.value
        : null;

    // 1. Primary path from /claim/[tap_id]: resolve org_id + chads_pid directly from tap_events
    if (isValidUuid(body.tap_id)) {
      const { data: tap, error: tapError } = await supabase
        .from("tap_events")
        .select("org_id, chads_pid")
        .eq("id", body.tap_id)
        .maybeSingle();

      if (tapError) {
        console.error("[identity-link] Failed to lookup tap_id:", tapError.message);
        metric("identity.linked", 1, { outcome: "db_error", source });
        return NextResponse.json(
          { error: "Unable to resolve tap event." },
          { status: 500, headers: CORS_HEADERS }
        );
      }

      if (!tap) {
        metric("identity.linked", 1, { outcome: "tap_not_found", source });
        return NextResponse.json(
          { error: "Tap event not found." },
          { status: 404, headers: CORS_HEADERS }
        );
      }

      orgId = tap.org_id;
      chadsPid = tap.chads_pid;
    }

    if (!chadsPid) {
      metric("identity.linked", 1, { outcome: "missing_pid", source });
      return NextResponse.json(
        { error: "Missing valid chads_pid or tap_id." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    // 2. Checkout pixel path: resolve org_id via org_slug or latest tap_events row for chads_pid
    if (!orgId && body.org_slug) {
      const { data: org } = await supabase
        .from("organizations")
        .select("id")
        .eq("slug", body.org_slug.trim().toLowerCase())
        .maybeSingle();
      orgId = org?.id ?? null;
    }

    if (!orgId) {
      const { data: latestTap } = await supabase
        .from("tap_events")
        .select("org_id")
        .eq("chads_pid", chadsPid)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      orgId = latestTap?.org_id ?? null;
    }

    if (!orgId) {
      metric("identity.linked", 1, { outcome: "org_not_found", source });
      return NextResponse.json(
        { error: "Unable to resolve organization for chads_pid." },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    const identity = await upsertIdentityNode({
      orgId,
      chadsPid,
      email,
      phone,
      source,
    });

    metric("identity.linked", 1, { outcome: "success", source });

    return NextResponse.json(
      {
        ok: true,
        identity_id: identity.id,
        chads_pid: identity.chads_pid,
        source: identity.source,
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("[identity-link] Unexpected error:", error);
    metric("identity.linked", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Internal server error while linking identity." },
      { status: 500, headers: CORS_HEADERS }
    );
  } finally {
    metric("identity.link.duration_ms", performance.now() - startedAt);
  }
}
