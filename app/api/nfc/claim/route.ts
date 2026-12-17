import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isValidUuid, normalizeTagCode } from "@/lib/nfc/crypto";
import { verifyActivationPin } from "@/lib/nfc/factory";
import { resolveIdOrigin } from "@/lib/nfc/redirect";
import type { PlanTier } from "@/lib/plans/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLAN_RANK: Record<PlanTier, number> = {
  free: 0,
  solo: 1,
  teams: 2,
  omni: 3,
};

interface ClaimCardBody {
  tag_code?: string;
  activation_pin?: string;
  org_id?: string;
}

/**
 * Official Chads Physical Card Activation (`POST /api/nfc/claim`)
 *
 * Only serials issued in `nfc_factory_inventory` (via Back Office batches or
 * paid `/store` orders) with a matching 6-character `activation_pin` can be
 * linked to a customer's account and configured.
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
      return NextResponse.json(
        { error: "Inicia sesión para activar tu tarjeta Chads." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as ClaimCardBody | null;
    const tagCode = normalizeTagCode(body?.tag_code ?? "");
    const rawPin = (body?.activation_pin ?? "").trim();

    if (!tagCode) {
      return NextResponse.json(
        { error: "Ingresa un código de tarjeta válido (ej. SOLO-A1B2C3)." },
        { status: 400 }
      );
    }

    if (rawPin.length < 4 || rawPin.length > 12) {
      return NextResponse.json(
        { error: "Ingresa el PIN de activación de 6 dígitos de tu empaque." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();

    // 1. Verify membership and resolve target organization
    let orgId: string | null = null;
    if (body?.org_id && isValidUuid(body.org_id)) {
      const { data: member } = await admin
        .from("organization_members")
        .select("org_id")
        .eq("user_id", user.id)
        .eq("org_id", body.org_id)
        .maybeSingle();
      orgId = member?.org_id ?? null;
    }

    if (!orgId) {
      const { data: member } = await admin
        .from("organization_members")
        .select("org_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      orgId = member?.org_id ?? null;
    }

    if (!orgId) {
      return NextResponse.json(
        {
          error:
            "Completa primero tu perfil en Chads antes de vincular tu tarjeta.",
        },
        { status: 400 }
      );
    }

    // 2. Lookup official factory serial
    const { data: inv, error: invErr } = await admin
      .from("nfc_factory_inventory")
      .select("*")
      .eq("tag_code", tagCode)
      .maybeSingle();

    if (invErr || !inv) {
      metric("nfc.claim", 1, { outcome: "not_official" });
      return NextResponse.json(
        {
          error:
            "Este código no corresponde a una tarjeta Chads oficial. Verifica el código o adquiere tu tarjeta en chads.mx/store.",
        },
        { status: 404 }
      );
    }

    if (inv.status === "revoked") {
      metric("nfc.claim", 1, { outcome: "revoked" });
      return NextResponse.json(
        {
          error:
            "Esta tarjeta fue desactivada por soporte de Chads. Contáctanos si crees que es un error.",
        },
        { status: 403 }
      );
    }

    if (inv.status === "claimed") {
      metric("nfc.claim", 1, { outcome: "already_claimed" });
      return NextResponse.json(
        { error: "Esta tarjeta Chads ya fue activada anteriormente." },
        { status: 409 }
      );
    }

    if (!verifyActivationPin(inv.activation_pin, rawPin)) {
      metric("nfc.claim", 1, { outcome: "invalid_pin" });
      return NextResponse.json(
        {
          error:
            "PIN de activación incorrecto. Revisa el código de 6 dígitos en tu empaque.",
        },
        { status: 403 }
      );
    }

    // 3. Load org + profile + default store
    const [orgRes, profileRes, storeRes] = await Promise.all([
      admin
        .from("organizations")
        .select("id, name, slug, plan_tier")
        .eq("id", orgId)
        .single(),
      admin
        .from("digital_profiles")
        .select("id, handle, display_name")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      admin
        .from("stores")
        .select("id")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
    ]);

    const org = orgRes.data;
    if (!org) {
      return NextResponse.json(
        { error: "Organización no encontrada." },
        { status: 404 }
      );
    }

    // Upgrade organization plan tier if the physical card unlocks a higher plan
    const currentTier = (org.plan_tier as PlanTier) || "free";
    const cardTier = (inv.plan_tier as PlanTier) || "solo";
    if (PLAN_RANK[cardTier] > PLAN_RANK[currentTier]) {
      await admin
        .from("organizations")
        .update({ plan_tier: cardTier })
        .eq("id", org.id);
    }

    let storeId = storeRes.data?.id ?? null;
    if (!storeId) {
      const { data: createdStore, error: storeErr } = await admin
        .from("stores")
        .insert({ org_id: org.id, name: "Personal NFC", city: "México" })
        .select("id")
        .single();
      if (storeErr || !createdStore) {
        return NextResponse.json(
          { error: "No se pudo inicializar el espacio para tu tarjeta NFC." },
          { status: 500 }
        );
      }
      storeId = createdStore.id;
    }

    const idOrigin = resolveIdOrigin(request.url);
    const profile = profileRes.data;
    const handle = profile?.handle || org.slug;
    const destinationUrl = `${idOrigin}/u/${handle}?src=nfc`;

    // 4. Atomically claim inventory row first (guards against race conditions)
    const { data: claimedInv, error: claimErr } = await admin
      .from("nfc_factory_inventory")
      .update({
        status: "claimed",
        claimed_org_id: org.id,
        claimed_by_user_id: user.id,
        claimed_at: new Date().toISOString(),
      })
      .eq("id", inv.id)
      .eq("status", "unclaimed")
      .select("id")
      .maybeSingle();

    if (claimErr || !claimedInv) {
      return NextResponse.json(
        { error: "Esta tarjeta ya fue activada hace unos momentos." },
        { status: 409 }
      );
    }

    // 5. Create live nfc_tags row for this customer
    const { data: tag, error: tagErr } = await admin
      .from("nfc_tags")
      .insert({
        tag_code: inv.tag_code,
        org_id: org.id,
        store_id: storeId,
        staff_name: profile?.display_name || org.name,
        flow_mode: "direct_redirect",
        destination_url: destinationUrl,
        device_type: inv.device_type,
        card_finish: inv.card_finish,
        is_active: true,
      })
      .select(
        "id, tag_code, staff_name, destination_url, device_type, card_finish, is_active"
      )
      .single();

    if (tagErr || !tag) {
      // Roll back claim status if nfc_tags insert fails
      await admin
        .from("nfc_factory_inventory")
        .update({
          status: "unclaimed",
          claimed_org_id: null,
          claimed_by_user_id: null,
          claimed_at: null,
        })
        .eq("id", inv.id);

      return NextResponse.json(
        { error: tagErr?.message || "No se pudo vincular la tarjeta NFC." },
        { status: 500 }
      );
    }

    await admin
      .from("nfc_factory_inventory")
      .update({ claimed_tag_id: tag.id })
      .eq("id", inv.id);

    if (profile?.id) {
      await admin
        .from("digital_profiles")
        .update({ nfc_tag_id: tag.id })
        .eq("id", profile.id);
    }

    revalidateTag(`nfc-tag:${tag.tag_code}`);

    metric("nfc.claim", 1, { outcome: "success", plan_tier: cardTier });
    return NextResponse.json(
      {
        ok: true,
        card: {
          id: tag.id,
          tagCode: tag.tag_code,
          labelName: tag.staff_name ?? org.name,
          destinationUrl: tag.destination_url,
          deviceType: tag.device_type,
          cardFinish: tag.card_finish,
          isActive: tag.is_active,
          totalTaps: 0,
        },
        upgradedPlan:
          PLAN_RANK[cardTier] > PLAN_RANK[currentTier] ? cardTier : null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/nfc/claim] Error:", err);
    return NextResponse.json(
      { error: "Error inesperado al activar tu tarjeta." },
      { status: 500 }
    );
  } finally {
    metric("nfc.claim.duration_ms", performance.now() - startedAt);
  }
}
