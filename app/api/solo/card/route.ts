import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { resolveIdOrigin } from "@/lib/nfc/redirect";
import {
  getPlanConfig,
  hasPlanFeature,
  normalizePlanTier,
} from "@/lib/plans/entitlements";
import type { NfcCardFinish, NfcDeviceType } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ActivateSoloCardBody {
  org_id?: string;
  profile_id?: string;
  destination_url?: string;
  label_name?: string;
  device_type?: NfcDeviceType;
  card_finish?: NfcCardFinish;
}

const VALID_DEVICE_TYPES: ReadonlySet<NfcDeviceType> = new Set([
  "card",
  "keychain",
  "sticker",
]);
const VALID_FINISHES: ReadonlySet<NfcCardFinish> = new Set([
  "matte_black",
  "chads_orange",
  "frost_white",
]);

/**
 * One-click NFC Card / Keychain Activation for Chad Solo (`POST /api/solo/card`)
 * Enforces `soloNfcCard` entitlement + `maxNfcTags` limit under RLS.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as ActivateSoloCardBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      return NextResponse.json({ error: "org_id válido requerido." }, { status: 400 });
    }

    const [orgRes, existingTagsRes, storesRes, profileRes] = await Promise.all([
      supabase
        .from("organizations")
        .select("id, name, slug, plan_tier")
        .eq("id", body.org_id)
        .maybeSingle(),
      supabase
        .from("nfc_tags")
        .select("id, tag_code")
        .eq("org_id", body.org_id),
      supabase
        .from("stores")
        .select("id")
        .eq("org_id", body.org_id)
        .limit(1),
      body.profile_id && isValidUuid(body.profile_id)
        ? supabase
            .from("digital_profiles")
            .select("id, handle, display_name")
            .eq("id", body.profile_id)
            .maybeSingle()
        : supabase
            .from("digital_profiles")
            .select("id, handle, display_name")
            .eq("org_id", body.org_id)
            .limit(1)
            .maybeSingle(),
    ]);

    const org = orgRes.data;
    if (!org) {
      return NextResponse.json({ error: "Organización no encontrada." }, { status: 404 });
    }

    const planTier = normalizePlanTier(org.plan_tier);
    const plan = getPlanConfig(planTier);

    if (!hasPlanFeature(planTier, "soloNfcCard")) {
      metric("solo.card.activated", 1, { outcome: "plan_locked" });
      return NextResponse.json(
        {
          error:
            "Tu plan Chad Free no incluye tarjeta/llavero NFC físico. Sube a Chad Solo para activarlo.",
        },
        { status: 403 }
      );
    }

    const currentCount = existingTagsRes.data?.length ?? 0;
    if (plan.maxNfcTags !== null && currentCount >= plan.maxNfcTags) {
      metric("solo.card.activated", 1, { outcome: "limit_reached" });
      return NextResponse.json(
        {
          error: `Tu plan ${plan.name} permite máximo ${plan.maxNfcTags} tarjeta(s) NFC activa(s).`,
        },
        { status: 403 }
      );
    }

    let storeId = storesRes.data?.[0]?.id ?? null;
    if (!storeId) {
      const { data: newStore, error: storeErr } = await supabase
        .from("stores")
        .insert({ org_id: org.id, name: "Personal NFC", city: "México" })
        .select("id")
        .single();
      if (storeErr || !newStore) {
        return NextResponse.json(
          { error: "No se pudo inicializar el espacio para tu tarjeta NFC." },
          { status: 500 }
        );
      }
      storeId = newStore.id;
    }

    const idOrigin = resolveIdOrigin(request.url);
    const profile = profileRes.data;
    const defaultDestination = profile
      ? `${idOrigin}/u/${profile.handle}?src=nfc`
      : `${idOrigin}/claim/demo`;

    const destinationUrl = body.destination_url?.trim() || defaultDestination;
    const tagCode = `SOLO-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const deviceType: NfcDeviceType =
      body.device_type && VALID_DEVICE_TYPES.has(body.device_type)
        ? body.device_type
        : "card";
    const cardFinish: NfcCardFinish =
      body.card_finish && VALID_FINISHES.has(body.card_finish)
        ? body.card_finish
        : "matte_black";

    const { data: tag, error: tagErr } = await supabase
      .from("nfc_tags")
      .insert({
        tag_code: tagCode,
        org_id: org.id,
        store_id: storeId,
        staff_name: body.label_name?.trim() || profile?.display_name || org.name,
        flow_mode: "direct_redirect",
        destination_url: destinationUrl,
        device_type: deviceType,
        card_finish: cardFinish,
        is_active: true,
      })
      .select(
        "id, tag_code, destination_url, staff_name, device_type, card_finish, is_active"
      )
      .single();

    if (tagErr || !tag) {
      metric("solo.card.activated", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo activar tu tarjeta NFC." },
        { status: 500 }
      );
    }

    if (profile) {
      await supabase
        .from("digital_profiles")
        .update({ nfc_tag_id: tag.id })
        .eq("id", profile.id);
    }

    metric("solo.card.activated", 1, { outcome: "success" });

    return NextResponse.json(
      {
        ok: true,
        tag,
        nfc_url: `${idOrigin}/t/${tag.tag_code}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/solo/card] Error:", error);
    metric("solo.card.activated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al activar tu tarjeta NFC." },
      { status: 500 }
    );
  } finally {
    metric("solo.card.duration_ms", performance.now() - startedAt);
  }
}
