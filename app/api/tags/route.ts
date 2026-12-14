import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid, normalizeTagCode } from "@/lib/nfc/crypto";
import { resolveIdOrigin } from "@/lib/nfc/redirect";
import { getPlanConfig, normalizePlanTier } from "@/lib/plans/entitlements";
import type { FlowMode } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateTagPayload {
  org_id?: string;
  store_id?: string;
  tag_code?: string;
  staff_name?: string;
  flow_mode?: FlowMode;
  destination_url?: string;
  whatsapp_number?: string;
  incentive_title?: string;
  incentive_code?: string;
  enable_dynamic_signature?: boolean;
}

const VALID_FLOW_MODES: ReadonlySet<FlowMode> = new Set([
  "direct_redirect",
  "incentive_whatsapp",
  "incentive_form",
]);

function generateRandomTagCode(): string {
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString("hex").toUpperCase();
  return `CHD-${num}${suffix}`;
}

/**
 * RLS-protected NFC Tag Creation (`POST /api/tags`)
 * Requires an authenticated Supabase Auth session; PostgreSQL RLS verifies
 * `org_id IN (SELECT public.user_org_ids())`.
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
      metric("tags.created", 1, { outcome: "unauthorized" });
      return NextResponse.json(
        { error: "Debes iniciar sesión para crear tags NFC." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as CreateTagPayload | null;
    if (!body || typeof body !== "object") {
      metric("tags.created", 1, { outcome: "invalid_json" });
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    if (!isValidUuid(body.org_id) || !isValidUuid(body.store_id)) {
      metric("tags.created", 1, { outcome: "invalid_ids" });
      return NextResponse.json(
        { error: "org_id y store_id deben ser UUID válidos." },
        { status: 400 }
      );
    }

    // Enforce plan entitlement (maxNfcTags) under RLS
    const [orgPlanRes, existingCountRes] = await Promise.all([
      supabase
        .from("organizations")
        .select("plan_tier")
        .eq("id", body.org_id)
        .maybeSingle(),
      supabase
        .from("nfc_tags")
        .select("id", { count: "exact", head: true })
        .eq("org_id", body.org_id),
    ]);

    const plan = getPlanConfig(normalizePlanTier(orgPlanRes.data?.plan_tier));
    const currentCount = existingCountRes.count ?? 0;
    if (plan.maxNfcTags !== null && currentCount >= plan.maxNfcTags) {
      metric("tags.created", 1, { outcome: "plan_limit" });
      return NextResponse.json(
        {
          error:
            plan.maxNfcTags === 0
              ? `Tu plan ${plan.name} no incluye tarjetas NFC físicas. Actualiza a Chad Solo, Teams u Omni.`
              : `Alcanzaste el límite de ${plan.maxNfcTags} tarjeta(s) NFC de tu plan ${plan.name}. Actualiza tu plan para agregar más.`,
        },
        { status: 403 }
      );
    }

    const flowMode: FlowMode =
      body.flow_mode && VALID_FLOW_MODES.has(body.flow_mode)
        ? body.flow_mode
        : "incentive_whatsapp";

    const destinationRaw = body.destination_url?.trim() ?? "";
    let validatedUrl: string;
    try {
      const parsed = new URL(destinationRaw);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("Invalid protocol");
      }
      validatedUrl = parsed.toString();
    } catch {
      metric("tags.created", 1, { outcome: "invalid_url" });
      return NextResponse.json(
        { error: "Ingresa una URL destino válida (https://...)." },
        { status: 400 }
      );
    }

    const tagCode = body.tag_code?.trim()
      ? normalizeTagCode(body.tag_code)
      : generateRandomTagCode();

    if (!tagCode) {
      metric("tags.created", 1, { outcome: "invalid_tag_code" });
      return NextResponse.json(
        { error: "tag_code inválido (usa letras, números o guiones, ej. CHD-1042)." },
        { status: 400 }
      );
    }

    const signingSecret = body.enable_dynamic_signature
      ? crypto.randomBytes(16).toString("hex")
      : null;

    // Insert using user's RLS-scoped Supabase client (strict org_id tenant check)
    const { data: created, error } = await supabase
      .from("nfc_tags")
      .insert({
        tag_code: tagCode,
        org_id: body.org_id,
        store_id: body.store_id,
        staff_name: body.staff_name?.trim() || null,
        flow_mode: flowMode,
        destination_url: validatedUrl,
        whatsapp_number: body.whatsapp_number?.trim() || null,
        incentive_title: body.incentive_title?.trim() || null,
        incentive_code: body.incentive_code?.trim() || null,
        signing_secret: signingSecret,
        is_active: true,
      })
      .select(
        "id, tag_code, org_id, store_id, staff_name, flow_mode, destination_url, whatsapp_number, incentive_title, incentive_code, is_active, created_at"
      )
      .single();

    if (error || !created) {
      if (error?.code === "42501") {
        metric("tags.created", 1, { outcome: "forbidden", flow_mode: flowMode });
        return NextResponse.json(
          { error: "No tienes permisos para crear tags en esta organización." },
          { status: 403 }
        );
      }
      if (error?.code === "23505") {
        metric("tags.created", 1, { outcome: "duplicate_code", flow_mode: flowMode });
        return NextResponse.json(
          { error: `El código ${tagCode} ya existe. Usa otro identificador.` },
          { status: 409 }
        );
      }
      console.error("[api/tags] Failed to create nfc_tag:", error?.message);
      metric("tags.created", 1, { outcome: "db_error", flow_mode: flowMode });
      return NextResponse.json(
        { error: "No se pudo crear el tag NFC." },
        { status: 500 }
      );
    }

    const idOrigin = resolveIdOrigin(request.url);
    const nfcUrl = `${idOrigin}/t/${created.tag_code}`;

    metric("tags.created", 1, { outcome: "success", flow_mode: flowMode });

    return NextResponse.json(
      {
        ok: true,
        tag: created,
        nfc_url: nfcUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/tags] Unexpected error:", error);
    metric("tags.created", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al crear el tag NFC." },
      { status: 500 }
    );
  } finally {
    metric("tags.create.duration_ms", performance.now() - startedAt);
  }
}
