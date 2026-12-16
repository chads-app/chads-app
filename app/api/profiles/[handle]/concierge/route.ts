import { after, NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { normalizePlanTier } from "@/lib/plans/entitlements";
import {
  checkConciergeRateLimit,
  getOrgAiQuotaStatus,
  recordAiUsage,
  resolveGeminiModel,
} from "@/lib/ai/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ConciergeReplySchema = z.object({
  reply: z
    .string()
    .describe("Respuesta amable, concreta y breve en español (máximo 280 caracteres)"),
  suggested_action: z
    .enum(["lead", "booking", "whatsapp", "none"])
    .describe("Acción recomendada para el visitante según su pregunta"),
});

interface RouteContext {
  params: Promise<{ handle: string }>;
}

interface ConciergeBody {
  question?: string;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { handle: rawHandle } = await context.params;
  const handle = rawHandle.trim().toLowerCase();

  const body = (await request.json().catch(() => null)) as ConciergeBody | null;
  const question = body?.question?.trim().slice(0, 280) ?? "";
  if (question.length < 2) {
    return NextResponse.json(
      { error: "Escribe una pregunta breve." },
      { status: 400 }
    );
  }

  // Strict public rate limit per IP + handle (5 questions / hour)
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const rl = checkConciergeRateLimit(`${ip}:${handle}`);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Llegaste al límite de preguntas por ahora. Puedes dejar tus datos o escribir directo por WhatsApp.",
        code: "rate_limited",
      },
      { status: 429 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: profile } = await supabase
    .from("digital_profiles")
    .select(
      "id, org_id, handle, display_name, job_title, company_name, bio, website_url, phone, whatsapp, email, booking_enabled, lead_capture_enabled, ai_concierge_enabled, ai_context, is_public"
    )
    .eq("handle", handle)
    .eq("is_public", true)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: "Perfil no encontrado." }, { status: 404 });
  }

  if (!profile.ai_concierge_enabled) {
    return NextResponse.json(
      { error: "El asistente IA no está activado en este perfil." },
      { status: 403 }
    );
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("plan_tier")
    .eq("id", profile.org_id)
    .single();

  const planTier = normalizePlanTier(org?.plan_tier);
  if (planTier === "free") {
    return NextResponse.json(
      { error: "El Concierge IA está disponible a partir de Chad Solo." },
      { status: 403 }
    );
  }

  const quota = await getOrgAiQuotaStatus(
    profile.org_id,
    planTier,
    "paid_addon"
  );
  if (!quota.allowed) {
    return NextResponse.json(
      {
        error:
          "El asistente alcanzó su límite mensual de consultas adicionales. Deja tus datos o escribe directo por WhatsApp.",
        code: "addon_required",
      },
      { status: 429 }
    );
  }

  const ai = resolveGeminiModel();
  if (!ai) {
    return NextResponse.json(
      { error: "El asistente no está disponible temporalmente." },
      { status: 503 }
    );
  }

  try {
    const result = await generateText({
      model: ai.model,
      output: Output.object({ schema: ConciergeReplySchema }),
      maxOutputTokens: 170,
      temperature: 0.3,
      prompt: [
        `Eres el asistente virtual breve y cordial de ${profile.display_name}${profile.company_name ? ` (${profile.company_name})` : ""}.`,
        "REGLAS ESTRICTAS:",
        "- Responde ÚNICAMENTE con la información de abajo. Si no sabes un precio o detalle, dilo con honestidad e invita a dejar sus datos o agendar una llamada.",
        "- Máximo 280 caracteres, en español claro y profesional.",
        profile.job_title ? `Puesto: ${profile.job_title}` : "",
        profile.bio ? `Bio: ${profile.bio}` : "",
        profile.website_url ? `Web: ${profile.website_url}` : "",
        profile.ai_context ? `Contexto y servicios:\n${profile.ai_context.slice(0, 900)}` : "",
        `Acciones disponibles: ${[
          profile.booking_enabled ? "booking (agendar reunión)" : null,
          profile.lead_capture_enabled ? "lead (dejar datos)" : null,
          profile.whatsapp || profile.phone ? "whatsapp" : null,
        ]
          .filter(Boolean)
          .join(", ")}`,
        `\nPregunta del visitante:\n"${question}"`,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    after(async () => {
      await recordAiUsage({
        orgId: profile.org_id,
        feature: "profile_concierge",
        billingTier: "paid_addon",
        model: ai.modelId,
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        totalTokens: result.usage?.totalTokens,
      });
    });

    return NextResponse.json({
      ok: true,
      reply: result.output.reply,
      suggested_action: result.output.suggested_action,
      remaining_messages: rl.remaining,
    });
  } catch (error) {
    console.error("[api/profiles/[handle]/concierge] Error:", error);
    return NextResponse.json(
      { error: "No pudimos responder en este momento. Intenta dejar tus datos." },
      { status: 500 }
    );
  }
}
