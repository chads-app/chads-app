import crypto from "node:crypto";
import { unstable_cache } from "next/cache";
import { after, NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  detectDeviceOs,
  generateClaimCode,
  hashUserAgent,
  isValidUuid,
  normalizeTagCode,
  verifyNfcSignature,
} from "@/lib/nfc/crypto";
import {
  buildMerchantDestinationUrl,
  buildWhatsAppBridgeUrl,
  resolveIdOrigin,
} from "@/lib/nfc/redirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHADS_PID_COOKIE = "chads_pid";
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

interface RouteContext {
  params: Promise<{ tag_code: string }>;
}

interface ResolvedTagPayload {
  tag: {
    id: string;
    tag_code: string;
    org_id: string;
    store_id: string;
    staff_name: string | null;
    flow_mode: "direct_redirect" | "incentive_whatsapp" | "incentive_form";
    destination_url: string;
    whatsapp_number: string | null;
    incentive_title: string | null;
    incentive_code: string | null;
    signing_secret: string | null;
    last_counter: number | null;
    is_active: boolean;
  } | null;
  teamCardCode: string | null;
  factoryStatus: "unclaimed" | "revoked" | null;
}

async function fetchTagFromDb(tagCode: string): Promise<ResolvedTagPayload> {
  const supabase = getSupabaseAdmin();

  const { data: tag, error: tagError } = await supabase
    .from("nfc_tags")
    .select(
      "id, tag_code, org_id, store_id, staff_name, flow_mode, destination_url, whatsapp_number, incentive_title, incentive_code, signing_secret, last_counter, is_active"
    )
    .eq("tag_code", tagCode)
    .eq("is_active", true)
    .maybeSingle();

  if (tagError) {
    throw new Error(tagError.message);
  }

  if (tag) {
    return { tag, teamCardCode: null, factoryStatus: null };
  }

  const { data: teamCard } = await supabase
    .from("team_cards")
    .select("tag_code")
    .ilike("tag_code", tagCode)
    .eq("status", "active")
    .maybeSingle();

  if (teamCard?.tag_code) {
    return {
      tag: null,
      teamCardCode: teamCard.tag_code,
      factoryStatus: null,
    };
  }

  const { data: factoryCard } = await supabase
    .from("nfc_factory_inventory")
    .select("status")
    .eq("tag_code", tagCode)
    .maybeSingle();

  const factoryStatus =
    factoryCard?.status === "unclaimed" || factoryCard?.status === "revoked"
      ? factoryCard.status
      : null;

  return {
    tag: null,
    teamCardCode: null,
    factoryStatus,
  };
}

function getCachedTag(tagCode: string): Promise<ResolvedTagPayload> {
  return unstable_cache(
    async () => fetchTagFromDb(tagCode),
    ["nfc-tag-lookup", tagCode],
    { revalidate: 60, tags: [`nfc-tag:${tagCode}`] }
  )();
}

/**
 * NFC Capture Engine (`id.chads.mx/t/[tag_code]`)
 *
 * 1. Validates tag_code & anti-fraud chip parameters (?ctr=...&sig=...)
 * 2. Preserves or issues a 30-day first-party `chads_pid` UUID cookie
 * 3. Persists the physical tap in `tap_events` (non-blocking via `after()` for direct redirects)
 * 4. Redirects in <500ms according to `flow_mode`:
 *    - `direct_redirect`    -> Merchant storefront or Chads profile
 *    - `incentive_form`     -> Micro-landing `/claim/[tap_id]`
 *    - `incentive_whatsapp` -> Micro-landing `/claim/[tap_id]?channel=whatsapp`
 *                              (or direct `wa.me` when `?direct_wa=1` is set)
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();
  const { tag_code: rawTagCode } = await context.params;
  const tagCode = normalizeTagCode(rawTagCode);

  if (!tagCode) {
    metric("nfc.tap", 1, { outcome: "invalid_tag_code" });
    return NextResponse.json(
      { error: "Invalid NFC tag code format." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const searchParams = request.nextUrl.searchParams;
    const ctrParam = searchParams.get("ctr");
    const sigParam = searchParams.get("sig");
    const hasSignedParams = Boolean(ctrParam && sigParam);

    let resolved: ResolvedTagPayload;
    try {
      // Signed NTAG 424 DNA taps read fresh `last_counter` for strict replay protection;
      // static NFC tags use short-lived cache invalidated on tag edits.
      resolved = hasSignedParams
        ? await fetchTagFromDb(tagCode)
        : await getCachedTag(tagCode);
    } catch (lookupError) {
      console.error("[nfc-capture] Failed to fetch nfc_tag:", lookupError);
      metric("nfc.tap", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "Unable to resolve NFC tag at this time." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { tag, teamCardCode, factoryStatus } = resolved;

    if (!tag) {
      if (teamCardCode) {
        const idOrigin = resolveIdOrigin(request.url);
        const teamUrl = new URL(`/c/${teamCardCode}`, idOrigin);
        if (searchParams.get("expo") === "1") {
          teamUrl.searchParams.set("expo", "1");
        }
        metric("nfc.tap", 1, { outcome: "team_card_redirect" });
        return NextResponse.redirect(teamUrl.toString(), { status: 302 });
      }

      if (factoryStatus === "unclaimed") {
        const reqUrl = new URL(request.url);
        const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN;
        const activateOrigin =
          reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1"
            ? reqUrl.origin
            : appDomain
              ? `https://${appDomain}`
              : reqUrl.origin;
        const activateUrl = new URL(
          `/activate/${encodeURIComponent(tagCode)}`,
          activateOrigin
        );
        metric("nfc.tap", 1, { outcome: "factory_unclaimed_redirect" });
        return NextResponse.redirect(activateUrl.toString(), {
          status: 302,
          headers: { "Cache-Control": "no-store" },
        });
      }

      if (factoryStatus === "revoked") {
        metric("nfc.tap", 1, { outcome: "factory_revoked" });
        return NextResponse.json(
          { error: "Esta tarjeta Chads fue desactivada.", tag_code: tagCode },
          { status: 410, headers: { "Cache-Control": "no-store" } }
        );
      }

      metric("nfc.tap", 1, { outcome: "not_found" });
      return NextResponse.json(
        { error: "NFC tag not found or inactive.", tag_code: tagCode },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Reuse existing first-party chads_pid cookie when valid so multi-tap shoppers share one profile
    const existingCookiePid = request.cookies.get(CHADS_PID_COOKIE)?.value;
    const chadsPid = isValidUuid(existingCookiePid)
      ? existingCookiePid
      : crypto.randomUUID();

    const verification = verifyNfcSignature({
      tagCode: tag.tag_code,
      ctrParam,
      sigParam,
      secret: tag.signing_secret ?? process.env.CHADS_TAG_SIGNING_SECRET ?? null,
      lastCounter: Number(tag.last_counter ?? 0),
    });

    const userAgent = request.headers.get("user-agent") ?? "";
    const deviceOs = detectDeviceOs(userAgent);
    const userAgentHash = hashUserAgent(userAgent);
    const claimCode =
      tag.flow_mode === "incentive_whatsapp" || tag.flow_mode === "incentive_form"
        ? generateClaimCode()
        : null;

    const tapId = crypto.randomUUID();
    const tapRow = {
      id: tapId,
      tag_id: tag.id,
      org_id: tag.org_id,
      store_id: tag.store_id,
      chads_pid: chadsPid,
      claim_code: claimCode,
      is_verified_tap: verification.isVerified,
      chip_counter: verification.parsedCounter,
      device_os: deviceOs,
      user_agent_hash: userAgentHash,
    };

    const isDirectWhatsApp =
      tag.flow_mode === "incentive_whatsapp" &&
      searchParams.get("direct_wa") === "1" &&
      Boolean(tag.whatsapp_number && claimCode);
    const needsSyncTapInsert =
      tag.flow_mode !== "direct_redirect" && !isDirectWhatsApp;

    if (needsSyncTapInsert) {
      const { error: insertError } = await supabase
        .from("tap_events")
        .insert(tapRow);

      if (insertError) {
        console.error(
          "[nfc-capture] Failed to insert tap_event:",
          insertError.message
        );
        metric("nfc.tap", 1, {
          outcome: "insert_error",
          flow_mode: tag.flow_mode,
        });
        return NextResponse.json(
          { error: "Failed to record tap event." },
          { status: 500, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    // Persist tap_event (for direct redirects) and monotonic NFC counter asynchronously
    if (!needsSyncTapInsert || (verification.isVerified && verification.parsedCounter !== null)) {
      const nextCounter =
        verification.isVerified && verification.parsedCounter !== null
          ? verification.parsedCounter
          : null;

      after(async () => {
        if (!needsSyncTapInsert) {
          const { error: asyncInsertErr } = await supabase
            .from("tap_events")
            .insert(tapRow);
          if (asyncInsertErr) {
            console.error(
              "[nfc-capture] Async tap_event insert failed:",
              asyncInsertErr.message
            );
          }
        }

        if (nextCounter !== null) {
          const { error: counterErr } = await supabase
            .from("nfc_tags")
            .update({ last_counter: nextCounter })
            .eq("id", tag.id)
            .lt("last_counter", nextCounter);

          if (counterErr) {
            console.error(
              "[nfc-capture] Failed to advance tag counter:",
              counterErr.message
            );
          }
        }
      });
    }

    // Determine redirect target based on flow_mode
    const idOrigin = resolveIdOrigin(request.url);
    let redirectTarget: string;

    if (tag.flow_mode === "direct_redirect") {
      redirectTarget = buildMerchantDestinationUrl({
        destinationUrl: tag.destination_url,
        storeId: tag.store_id,
        tagCode: tag.tag_code,
        chadsPid,
      });
    } else if (isDirectWhatsApp && tag.whatsapp_number && claimCode) {
      redirectTarget = buildWhatsAppBridgeUrl({
        whatsappNumber: tag.whatsapp_number,
        claimCode,
      });
    } else {
      const claimUrl = new URL(`/claim/${tapId}`, idOrigin);
      if (tag.flow_mode === "incentive_whatsapp") {
        claimUrl.searchParams.set("channel", "whatsapp");
      }
      redirectTarget = claimUrl.toString();
    }

    const response = NextResponse.redirect(redirectTarget, { status: 302 });
    const isProduction = process.env.NODE_ENV === "production";

    response.cookies.set(CHADS_PID_COOKIE, chadsPid, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      maxAge: THIRTY_DAYS_SECONDS,
      path: "/",
    });

    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private"
    );
    response.headers.set("X-Chads-Tap-Id", tapId);
    response.headers.set(
      "X-Chads-Verified",
      verification.isVerified ? "1" : "0"
    );

    metric("nfc.tap", 1, {
      outcome: "success",
      flow_mode: tag.flow_mode,
      verified: String(verification.isVerified),
      device_os: deviceOs,
    });

    return response;
  } catch (error) {
    console.error("[nfc-capture] Unexpected error:", error);
    metric("nfc.tap", 1, { outcome: "unexpected_error" });
    return NextResponse.json(
      { error: "Internal server error while processing NFC tap." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  } finally {
    metric("nfc.tap.duration_ms", performance.now() - startedAt);
  }
}
