import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { normalizePlanTier, type PlanTier } from "@/lib/plans/entitlements";
import {
  AI_PRO_ADDON_PRICE_MXN,
  getOrgAiQuotaStatus,
  resolveGeminiModel,
  type AiQuotaStatus,
  type ResolvedAiModel,
} from "@/lib/ai/gemini";
import type { AiBillingTier } from "@/lib/types/database";

export interface AuthorizedAiContext {
  userId: string;
  userEmail: string | null;
  orgId: string;
  orgName: string;
  planTier: PlanTier;
  quota: AiQuotaStatus;
  ai: ResolvedAiModel;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}

type AuthFailure = { ok: false; response: NextResponse };
type AuthSuccess = { ok: true; ctx: AuthorizedAiContext };

export async function authorizeAiRequest(
  orgId: string | null | undefined,
  options?: {
    billingTier?: AiBillingTier;
    skipQuotaCheck?: boolean;
    skipModelCheck?: boolean;
  }
): Promise<AuthSuccess | AuthFailure> {
  if (!isValidUuid(orgId)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "org_id válido es requerido." },
        { status: 400 }
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "No autenticado." }, { status: 401 }),
    };
  }

  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .select("id, name, plan_tier")
    .eq("id", orgId)
    .maybeSingle();

  if (orgError || !org) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sin acceso a esta organización." },
        { status: 403 }
      ),
    };
  }

  const planTier = normalizePlanTier(org.plan_tier);
  const billingTier: AiBillingTier = options?.billingTier ?? "included_config";
  const quota = await getOrgAiQuotaStatus(org.id, planTier, billingTier);

  if (!options?.skipQuotaCheck && !quota.allowed) {
    const isPaidBucket = billingTier === "paid_addon";
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: isPaidBucket
            ? `Agotaste tus ${quota.pro.limit} consultas adicionales de IA este mes. Activa Chads AI Pro (+$${AI_PRO_ADDON_PRICE_MXN} MXN/mes · 500 consultas extra) para continuar.`
            : `Alcanzaste el tope mensual de uso justo (${quota.config.limit} acciones de configuración IA). Puedes seguir configurando manualmente sin límite.`,
          code: isPaidBucket ? "addon_required" : "quota_exceeded",
          requires_addon: isPaidBucket,
          quota,
        },
        { status: 429 }
      ),
    };
  }

  const ai = resolveGeminiModel();
  if (!options?.skipModelCheck && !ai) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "IA no configurada aún en este entorno. Agrega GEMINI_API_KEY en Vercel para activar Gemini.",
          code: "ai_not_configured",
          quota,
        },
        { status: 503 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      userId: user.id,
      userEmail: user.email ?? null,
      orgId: org.id,
      orgName: org.name,
      planTier,
      quota,
      ai: ai as ResolvedAiModel,
      supabase,
    },
  };
}
