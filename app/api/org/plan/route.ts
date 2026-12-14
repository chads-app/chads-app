import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import {
  PLAN_TIERS,
  getPlanConfig,
  type PlanTier,
} from "@/lib/plans/entitlements";
import {
  isChadsDomainEmail,
  resolveDemoOrgIdForStaff,
} from "@/lib/demo/sales-rep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PlanPatchBody {
  org_id?: string;
  plan_tier?: string;
}

/**
 * RLS-protected Organization Plan Switcher (`PATCH /api/org/plan`)
 * Updates `organizations.plan_tier` under `orgs_update_admin` RLS policy.
 */
export async function PATCH(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("org.plan.changed", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as PlanPatchBody | null;
    if (!body || !PLAN_TIERS.includes(body.plan_tier as PlanTier)) {
      metric("org.plan.changed", 1, { outcome: "invalid_payload" });
      return NextResponse.json(
        { error: "plan_tier válido (free, solo, teams, omni) es requerido." },
        { status: 400 }
      );
    }

    const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
    const demoDomain = (
      process.env.NEXT_PUBLIC_DEMO_DOMAIN ?? "demo.chads.mx"
    ).toLowerCase();

    let targetOrgId = isValidUuid(body.org_id) ? body.org_id : null;
    if (!targetOrgId && host === demoDomain && isChadsDomainEmail(user.email)) {
      targetOrgId = await resolveDemoOrgIdForStaff(user.id);
    }
    if (!targetOrgId) {
      const { data: membership } = await supabase
        .from("organization_members")
        .select("org_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      targetOrgId = membership?.org_id ?? null;
    }

    if (!targetOrgId) {
      return NextResponse.json(
        { error: "No se encontró organización activa para este usuario." },
        { status: 404 }
      );
    }

    const nextTier = body.plan_tier as PlanTier;

    const { data: updated, error } = await supabase
      .from("organizations")
      .update({ plan_tier: nextTier })
      .eq("id", targetOrgId)
      .select("id, name, slug, plan_tier")
      .maybeSingle();

    if (error || !updated) {
      const isForbidden = error?.code === "42501" || !updated;
      metric("org.plan.changed", 1, {
        outcome: isForbidden ? "forbidden" : "db_error",
      });
      return NextResponse.json(
        {
          error: isForbidden
            ? "Solo administradores u owners pueden cambiar el plan."
            : "No se pudo actualizar el plan.",
        },
        { status: isForbidden ? 403 : 500 }
      );
    }

    metric("org.plan.changed", 1, { outcome: "success", plan_tier: nextTier });

    return NextResponse.json({
      ok: true,
      org: updated,
      default_route: getPlanConfig(nextTier).defaultRoute,
    });
  } catch (error) {
    console.error("[api/org/plan] Error:", error);
    metric("org.plan.changed", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al cambiar de plan." },
      { status: 500 }
    );
  } finally {
    metric("org.plan.duration_ms", performance.now() - startedAt);
  }
}
