import { revalidatePath, revalidateTag } from "next/cache";
import { after, NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { authorizeAiRequest } from "@/lib/ai/auth";
import { recordAiUsage } from "@/lib/ai/gemini";
import { normalizeEmail } from "@/lib/identity/normalize";
import { isValidUuid } from "@/lib/nfc/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CommandPlanSchema = z.object({
  intent: z.enum([
    "answer",
    "create_lead",
    "update_profile_bio",
    "draft_whatsapp",
    "navigate",
  ]),
  reply: z
    .string()
    .describe("Respuesta breve y clara en español (máximo 260 caracteres)"),
  matched_lead_ids: z
    .array(z.string())
    .max(5)
    .describe("IDs de leads relevantes del contexto si aplica"),
  proposed_lead: z
    .object({
      full_name: z.string(),
      phone: z.string().nullable(),
      email: z.string().nullable(),
      company: z.string().nullable(),
      notes: z.string().nullable(),
    })
    .nullable(),
  proposed_bio: z
    .string()
    .nullable()
    .describe("Nueva bio sugerida (máximo 220 caracteres) solo si intent=update_profile_bio"),
  whatsapp_draft: z
    .object({
      lead_id: z.string().nullable(),
      recipient_name: z.string(),
      phone: z.string().nullable(),
      message: z.string(),
    })
    .nullable(),
  target_route: z
    .enum([
      "/dashboard/profile",
      "/dashboard/my-card",
      "/dashboard/crm",
      "/dashboard/team",
      "/dashboard",
      "/dashboard/plans",
    ])
    .nullable(),
});

interface ExecuteActionPayload {
  type: "create_lead" | "update_profile_bio";
  lead?: {
    full_name: string;
    phone?: string | null;
    email?: string | null;
    company?: string | null;
    notes?: string | null;
  };
  bio?: string;
}

interface CommandBody {
  org_id?: string;
  prompt?: string;
  execute?: ExecuteActionPayload;
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as CommandBody | null;

  // 1-click confirmed execution path: ZERO extra AI tokens spent!
  if (body?.execute) {
    const auth = await authorizeAiRequest(body.org_id, {
      skipQuotaCheck: true,
      skipModelCheck: true,
    });
    if (!auth.ok) return auth.response;

    if (body.execute.type === "create_lead" && body.execute.lead) {
      const lead = body.execute.lead;
      const cleanName = lead.full_name?.trim().slice(0, 120);
      if (!cleanName) {
        return NextResponse.json(
          { error: "El nombre del prospecto es requerido." },
          { status: 400 }
        );
      }

      const { data: created, error } = await auth.ctx.supabase
        .from("crm_leads")
        .insert({
          org_id: auth.ctx.orgId,
          full_name: cleanName,
          phone: lead.phone?.trim().slice(0, 40) || null,
          email: lead.email ? normalizeEmail(lead.email) : null,
          company: lead.company?.trim().slice(0, 120) || null,
          notes: lead.notes?.trim().slice(0, 500) || null,
          stage: "new",
          source: "manual",
        })
        .select("id, full_name, company, phone, stage")
        .single();

      if (error || !created) {
        return NextResponse.json(
          { error: "No se pudo guardar el lead en el CRM." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        executed: true,
        message: `Lead "${created.full_name}" guardado en tu CRM.`,
        lead: created,
      });
    }

    if (body.execute.type === "update_profile_bio") {
      const newBio = body.execute.bio?.trim().slice(0, 280) ?? "";
      if (!newBio) {
        return NextResponse.json(
          { error: "La biografía no puede estar vacía." },
          { status: 400 }
        );
      }

      const { data: profile } = await auth.ctx.supabase
        .from("digital_profiles")
        .select("id, handle")
        .eq("org_id", auth.ctx.orgId)
        .limit(1)
        .maybeSingle();

      if (!profile || !isValidUuid(profile.id)) {
        return NextResponse.json(
          { error: "Aún no tienes un perfil digital creado." },
          { status: 404 }
        );
      }

      const { error } = await auth.ctx.supabase
        .from("digital_profiles")
        .update({ bio: newBio })
        .eq("id", profile.id)
        .eq("org_id", auth.ctx.orgId);

      if (error) {
        return NextResponse.json(
          { error: "No se pudo actualizar tu biografía." },
          { status: 500 }
        );
      }

      revalidateTag(`profile:${profile.handle}`);
      revalidatePath(`/u/${profile.handle}`);

      return NextResponse.json({
        ok: true,
        executed: true,
        message: "Biografía actualizada y publicada en tu tarjeta digital.",
      });
    }

    return NextResponse.json({ error: "Acción no soportada." }, { status: 400 });
  }

  // Natural language command planning path
  const auth = await authorizeAiRequest(body?.org_id);
  if (!auth.ok) return auth.response;

  const userPrompt = body?.prompt?.trim().slice(0, 400) ?? "";
  if (userPrompt.length < 2) {
    return NextResponse.json(
      { error: "Escribe una instrucción o pregunta para Chads." },
      { status: 400 }
    );
  }

  const [{ data: profile }, { data: leads }, { data: tags }] = await Promise.all([
    auth.ctx.supabase
      .from("digital_profiles")
      .select("handle, display_name, job_title, company_name, bio")
      .eq("org_id", auth.ctx.orgId)
      .limit(1)
      .maybeSingle(),
    auth.ctx.supabase
      .from("crm_leads")
      .select("id, full_name, company, phone, email, stage, notes, created_at")
      .eq("org_id", auth.ctx.orgId)
      .order("created_at", { ascending: false })
      .limit(15),
    auth.ctx.supabase
      .from("nfc_tags")
      .select("tag_code, flow_mode, destination_url, is_active")
      .eq("org_id", auth.ctx.orgId)
      .limit(8),
  ]);

  const leadsSummary = (leads ?? [])
    .map(
      (l) =>
        `id=${l.id} | ${l.full_name} (${l.company ?? "sin empresa"}) | tel=${l.phone ?? "n/a"} | etapa=${l.stage} | nota=${(l.notes ?? "").slice(0, 70)}`
    )
    .join("\n");

  const tagsSummary = (tags ?? [])
    .map(
      (t) =>
        `${t.tag_code} (${t.is_active ? "activa" : "pausada"}, ${t.flow_mode} -> ${t.destination_url})`
    )
    .join("\n");

  try {
    const result = await generateText({
      model: auth.ctx.ai.model,
      output: Output.object({ schema: CommandPlanSchema }),
      maxOutputTokens: 420,
      temperature: 0.25,
      prompt: [
        "Eres el copiloto agéntico de chads.mx (SaaS de tarjetas NFC, perfil digital y Mini CRM en México).",
        "Responde en español claro, directo y accionable. Nunca inventes leads ni datos que no estén en el contexto.",
        `Organización: ${auth.ctx.orgName} (Plan: ${auth.ctx.planTier})`,
        profile
          ? `Perfil actual: ${profile.display_name} · ${profile.job_title ?? ""} · ${profile.company_name ?? ""} · handle=/u/${profile.handle} · bio="${profile.bio ?? ""}"`
          : "Perfil actual: aún sin configurar.",
        leadsSummary ? `Últimos leads en CRM:\n${leadsSummary}` : "CRM: sin leads aún.",
        tagsSummary ? `Tarjetas NFC:\n${tagsSummary}` : "Tarjetas NFC: ninguna registrada aún.",
        `\nInstrucción del usuario:\n"${userPrompt}"`,
      ].join("\n"),
    });

    const plan = result.output;
    const leadMap = new Map((leads ?? []).map((l) => [l.id, l]));
    const matchedLeads = plan.matched_lead_ids
      .map((id) => leadMap.get(id))
      .filter((l): l is NonNullable<typeof l> => Boolean(l));

    let whatsappUrl: string | null = null;
    if (plan.whatsapp_draft) {
      const targetPhone =
        plan.whatsapp_draft.phone ||
        (plan.whatsapp_draft.lead_id
          ? leadMap.get(plan.whatsapp_draft.lead_id)?.phone ?? null
          : null);
      const digits = (targetPhone ?? "").replace(/\D/g, "");
      if (digits.length >= 10) {
        whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(
          plan.whatsapp_draft.message
        )}`;
      }
    }

    after(async () => {
      await recordAiUsage({
        orgId: auth.ctx.orgId,
        userId: auth.ctx.userId,
        feature: "command_bar",
        model: auth.ctx.ai.modelId,
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        totalTokens: result.usage?.totalTokens,
      });
    });

    return NextResponse.json({
      ok: true,
      plan,
      matched_leads: matchedLeads,
      whatsapp_url: whatsappUrl,
      quota: {
        ...auth.ctx.quota,
        used: auth.ctx.quota.used + 1,
        remaining: Math.max(0, auth.ctx.quota.remaining - 1),
      },
    });
  } catch (error) {
    console.error("[api/ai/command] Error:", error);
    return NextResponse.json(
      { error: "No pudimos procesar tu instrucción con Gemini en este momento." },
      { status: 500 }
    );
  }
}
