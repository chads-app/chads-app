import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import {
  getPlanConfig,
  hasPlanFeature,
  normalizePlanTier,
} from "@/lib/plans/entitlements";
import type { TeamCardStatus } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateTeamCardBody {
  org_id?: string;
  tag_code?: string;
  seller_id?: string | null;
  expo_mode_default?: boolean;
}

const TAG_CODE_REGEX = /^[A-Za-z0-9_-]{2,24}$/;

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
    .from("team_cards")
    .select("*")
    .order("created_at", { ascending: false });

  const { data, error } = isValidUuid(orgId)
    ? await base.eq("org_id", orgId)
    : await base;

  if (error) {
    return NextResponse.json(
      { error: "No se pudo cargar la flota de tarjetas." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, cards: data ?? [] });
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

    const body = (await request.json().catch(() => null)) as CreateTeamCardBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      return NextResponse.json({ error: "org_id válido requerido." }, { status: 400 });
    }

    const [orgRes, countRes] = await Promise.all([
      supabase
        .from("organizations")
        .select("plan_tier")
        .eq("id", body.org_id)
        .maybeSingle(),
      supabase
        .from("team_cards")
        .select("id", { count: "exact", head: true })
        .eq("org_id", body.org_id),
    ]);

    const org = orgRes.data;
    if (!org || !hasPlanFeature(normalizePlanTier(org.plan_tier), "teamsSuite")) {
      metric("team.card.created", 1, { outcome: "plan_locked" });
      return NextResponse.json(
        { error: "La flota B2B requiere plan Chad Teams o Chads Enterprise." },
        { status: 403 }
      );
    }

    const plan = getPlanConfig(normalizePlanTier(org.plan_tier));
    const currentCount = countRes.count ?? 0;
    if (plan.maxNfcTags !== null && currentCount >= plan.maxNfcTags) {
      metric("team.card.created", 1, { outcome: "limit_reached" });
      return NextResponse.json(
        {
          error: `Tu plan ${plan.name} permite máximo ${plan.maxNfcTags} tarjetas activas.`,
        },
        { status: 403 }
      );
    }

    const requestedCode = body.tag_code?.trim().toUpperCase();
    const tagCode =
      requestedCode && TAG_CODE_REGEX.test(requestedCode)
        ? requestedCode
        : `TM-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const sellerId =
      body.seller_id && isValidUuid(body.seller_id) ? body.seller_id : null;
    const status: TeamCardStatus = sellerId ? "active" : "unassigned";

    const { data: card, error } = await supabase
      .from("team_cards")
      .insert({
        org_id: body.org_id,
        tag_code: tagCode,
        seller_id: sellerId,
        status,
        expo_mode_default: Boolean(body.expo_mode_default),
      })
      .select("*")
      .single();

    if (error || !card) {
      const isDuplicate = error?.code === "23505";
      metric("team.card.created", 1, {
        outcome: isDuplicate ? "duplicate" : "db_error",
      });
      return NextResponse.json(
        {
          error: isDuplicate
            ? `El código ${tagCode} ya existe. Usa otro identificador.`
            : "No se pudo crear la tarjeta de equipo.",
        },
        { status: isDuplicate ? 409 : 500 }
      );
    }

    metric("team.card.created", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, card }, { status: 201 });
  } finally {
    metric("team.card.create.duration_ms", performance.now() - startedAt);
  }
}
