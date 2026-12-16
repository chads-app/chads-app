import { after, NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { authorizeAiRequest } from "@/lib/ai/auth";
import { recordAiUsage } from "@/lib/ai/gemini";
import { isValidUuid } from "@/lib/nfc/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FollowupSchema = z.object({
  subject: z
    .string()
    .nullable()
    .describe("Asunto breve solo si el canal es email; null si es whatsapp"),
  message: z
    .string()
    .describe(
      "Mensaje de seguimiento natural, cálido y directo en español de México, máximo 420 caracteres"
    ),
  next_step_tip: z
    .string()
    .describe("Recomendación de 1 línea sobre qué hacer después (máx 110 chars)"),
});

interface FollowupBody {
  org_id?: string;
  lead_id?: string;
  channel?: "whatsapp" | "email";
  tone?: "cercano" | "ejecutivo";
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as FollowupBody | null;
  const auth = await authorizeAiRequest(body?.org_id, {
    billingTier: "paid_addon",
  });
  if (!auth.ok) return auth.response;

  if (!isValidUuid(body?.lead_id)) {
    return NextResponse.json({ error: "lead_id válido es requerido." }, { status: 400 });
  }

  const channel = body?.channel === "email" ? "email" : "whatsapp";
  const tone = body?.tone === "ejecutivo" ? "ejecutivo" : "cercano";

  const [{ data: lead }, { data: activities }, { data: profile }] =
    await Promise.all([
      auth.ctx.supabase
        .from("crm_leads")
        .select("*")
        .eq("id", body.lead_id)
        .eq("org_id", auth.ctx.orgId)
        .maybeSingle(),
      auth.ctx.supabase
        .from("crm_activities")
        .select("activity_type, title, body, created_at")
        .eq("lead_id", body.lead_id)
        .eq("org_id", auth.ctx.orgId)
        .order("created_at", { ascending: false })
        .limit(4),
      auth.ctx.supabase
        .from("digital_profiles")
        .select("display_name, company_name, job_title")
        .eq("org_id", auth.ctx.orgId)
        .limit(1)
        .maybeSingle(),
    ]);

  if (!lead) {
    return NextResponse.json({ error: "Lead no encontrado." }, { status: 404 });
  }

  const senderName = profile?.display_name || auth.ctx.orgName;
  const senderCompany = profile?.company_name || auth.ctx.orgName;
  const historySummary = (activities ?? [])
    .map((a) => `- [${a.activity_type}] ${a.title}${a.body ? `: ${a.body}` : ""}`)
    .join("\n");

  try {
    const result = await generateText({
      model: auth.ctx.ai.model,
      output: Output.object({ schema: FollowupSchema }),
      maxOutputTokens: 320,
      temperature: 0.45,
      prompt: [
        `Redacta un mensaje de seguimiento por ${channel === "whatsapp" ? "WhatsApp" : "correo electrónico"} en tono ${tone} (español de México).`,
        "Reglas: breve, humano, sin clichés robóticos ('Espero que este mensaje te encuentre bien'), termina con una pregunta fácil de responder.",
        `Remitente: ${senderName} (${senderCompany})`,
        `Prospecto: ${lead.full_name}`,
        lead.company ? `Empresa del prospecto: ${lead.company}` : "",
        lead.interest ? `Interés: ${lead.interest}` : "",
        lead.notes ? `Notas: ${lead.notes}` : "",
        `Etapa actual: ${lead.stage} · Origen: ${lead.source}`,
        historySummary ? `Actividad reciente:\n${historySummary}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });

    const draft = result.output;
    const phoneDigits = (lead.phone ?? "").replace(/\D/g, "");
    const whatsappUrl =
      phoneDigits.length >= 10
        ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(draft.message)}`
        : null;

    after(async () => {
      await recordAiUsage({
        orgId: auth.ctx.orgId,
        userId: auth.ctx.userId,
        feature: "crm_followup",
        billingTier: "paid_addon",
        model: auth.ctx.ai.modelId,
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        totalTokens: result.usage?.totalTokens,
      });
    });

    return NextResponse.json({
      ok: true,
      channel,
      draft,
      whatsapp_url: whatsappUrl,
      mailto_url: lead.email
        ? `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(
            draft.subject || `Seguimiento · ${senderCompany}`
          )}&body=${encodeURIComponent(draft.message)}`
        : null,
      quota: {
        ...auth.ctx.quota,
        used: auth.ctx.quota.used + 1,
        remaining: Math.max(0, auth.ctx.quota.remaining - 1),
      },
    });
  } catch (error) {
    console.error("[api/ai/crm-followup] Error:", error);
    return NextResponse.json(
      { error: "No pudimos redactar el seguimiento con Gemini en este momento." },
      { status: 500 }
    );
  }
}
