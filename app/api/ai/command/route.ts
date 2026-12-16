import { revalidatePath, revalidateTag } from "next/cache";
import { after, NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { authorizeAiRequest } from "@/lib/ai/auth";
import {
  AI_PRO_ADDON_PRICE_MXN,
  recordAiUsage,
} from "@/lib/ai/gemini";
import { normalizeEmail } from "@/lib/identity/normalize";
import { isValidUuid, normalizeTagCode } from "@/lib/nfc/crypto";
import { normalizeBookingConfig } from "@/lib/booking/calendar";
import type { DigitalProfileRow, NfcTagRow } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

const CommandPlanSchema = z.object({
  intent: z.enum([
    "update_profile",
    "update_nfc_tag",
    "update_booking",
    "create_lead",
    "update_lead_stage",
    "search_saas",
    "navigate",
    "pro_query",
    "out_of_scope",
  ]),
  reply: z
    .string()
    .describe(
      "Respuesta clara y breve en español (máximo 240 caracteres). Si intent=out_of_scope, explica cortésmente que solo configuras y operas cuentas de Chads."
    ),
  matched_lead_ids: z.array(z.string()).max(5),
  proposed_profile_patch: z
    .object({
      display_name: z.string().nullable(),
      job_title: z.string().nullable(),
      company_name: z.string().nullable(),
      bio: z.string().nullable(),
      phone: z.string().nullable(),
      whatsapp: z.string().nullable(),
      website_url: z.string().nullable(),
      theme_style: z.enum(["light", "dark", "brand"]).nullable(),
      accent_color: z.string().nullable(),
      ai_concierge_enabled: z.boolean().nullable(),
    })
    .nullable(),
  proposed_tag_patch: z
    .object({
      tag_code: z.string().describe("Código exacto del tag NFC (ej. SOLO-5EFA87)"),
      destination_url: z.string().nullable(),
      flow_mode: z
        .enum(["direct_redirect", "incentive_whatsapp", "incentive_form"])
        .nullable(),
      is_active: z.boolean().nullable(),
    })
    .nullable(),
  proposed_booking_patch: z
    .object({
      booking_enabled: z.boolean().nullable(),
      title: z.string().nullable(),
      duration_min: z.number().int().min(15).max(120).nullable(),
      start_hour: z.number().int().min(6).max(21).nullable(),
      end_hour: z.number().int().min(7).max(22).nullable(),
    })
    .nullable(),
  proposed_lead: z
    .object({
      full_name: z.string(),
      phone: z.string().nullable(),
      email: z.string().nullable(),
      company: z.string().nullable(),
      notes: z.string().nullable(),
    })
    .nullable(),
  proposed_lead_stage: z
    .object({
      lead_id: z.string(),
      lead_name: z.string(),
      stage: z.enum(["new", "contacted", "followup", "won", "lost"]),
    })
    .nullable(),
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
      "/dashboard/assistant",
      "/dashboard/profile",
      "/dashboard/my-card",
      "/dashboard/crm",
      "/dashboard/team",
      "/dashboard",
      "/dashboard/plans",
      "/dashboard/settings",
    ])
    .nullable(),
});

type ExecuteActionPayload =
  | {
      type: "update_profile";
      patch: NonNullable<z.infer<typeof CommandPlanSchema>["proposed_profile_patch"]>;
    }
  | {
      type: "update_nfc_tag";
      patch: NonNullable<z.infer<typeof CommandPlanSchema>["proposed_tag_patch"]>;
    }
  | {
      type: "update_booking";
      patch: NonNullable<z.infer<typeof CommandPlanSchema>["proposed_booking_patch"]>;
    }
  | {
      type: "create_lead";
      lead: NonNullable<z.infer<typeof CommandPlanSchema>["proposed_lead"]>;
    }
  | {
      type: "update_lead_stage";
      lead_id: string;
      stage: "new" | "contacted" | "followup" | "won" | "lost";
    };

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

    const ex = body.execute;

    if (ex.type === "update_profile") {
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

      const updates: Partial<DigitalProfileRow> = {};
      if (ex.patch.display_name?.trim())
        updates.display_name = ex.patch.display_name.trim().slice(0, 100);
      if (ex.patch.job_title !== null && ex.patch.job_title !== undefined)
        updates.job_title = ex.patch.job_title.trim().slice(0, 100) || null;
      if (ex.patch.company_name !== null && ex.patch.company_name !== undefined)
        updates.company_name = ex.patch.company_name.trim().slice(0, 100) || null;
      if (ex.patch.bio !== null && ex.patch.bio !== undefined)
        updates.bio = ex.patch.bio.trim().slice(0, 280) || null;
      if (ex.patch.phone !== null && ex.patch.phone !== undefined)
        updates.phone = ex.patch.phone.trim().slice(0, 40) || null;
      if (ex.patch.whatsapp !== null && ex.patch.whatsapp !== undefined)
        updates.whatsapp = ex.patch.whatsapp.trim().slice(0, 40) || null;
      if (ex.patch.website_url?.trim()) {
        const raw = ex.patch.website_url.trim();
        const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        try {
          const u = new URL(withProto);
          if (u.protocol === "https:" || u.protocol === "http:") {
            updates.website_url = u.toString();
          }
        } catch {
          // ignore invalid url
        }
      }
      if (ex.patch.theme_style) updates.theme_style = ex.patch.theme_style;
      if (ex.patch.accent_color && HEX_COLOR_RE.test(ex.patch.accent_color.trim())) {
        updates.accent_color = ex.patch.accent_color.trim().toUpperCase();
      }
      if (typeof ex.patch.ai_concierge_enabled === "boolean") {
        updates.ai_concierge_enabled = ex.patch.ai_concierge_enabled;
      }

      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: "No hubo cambios válidos para aplicar al perfil." },
          { status: 400 }
        );
      }

      const { error } = await auth.ctx.supabase
        .from("digital_profiles")
        .update(updates)
        .eq("id", profile.id)
        .eq("org_id", auth.ctx.orgId);

      if (error) {
        return NextResponse.json(
          { error: "No se pudo actualizar tu perfil digital." },
          { status: 500 }
        );
      }

      revalidateTag(`profile:${profile.handle}`);
      revalidatePath(`/u/${profile.handle}`);

      return NextResponse.json({
        ok: true,
        executed: true,
        message: "Perfil digital actualizado y publicado en vivo.",
      });
    }

    if (ex.type === "update_nfc_tag") {
      const normalizedCode = normalizeTagCode(ex.patch.tag_code);
      if (!normalizedCode) {
        return NextResponse.json(
          { error: "Código de tarjeta NFC inválido." },
          { status: 400 }
        );
      }

      const { data: tag } = await auth.ctx.supabase
        .from("nfc_tags")
        .select("id, tag_code")
        .eq("org_id", auth.ctx.orgId)
        .ilike("tag_code", normalizedCode)
        .maybeSingle();

      if (!tag) {
        return NextResponse.json(
          { error: `No encontramos la tarjeta NFC ${normalizedCode} en tu cuenta.` },
          { status: 404 }
        );
      }

      const updates: Partial<NfcTagRow> = {};
      if (ex.patch.destination_url?.trim()) {
        const raw = ex.patch.destination_url.trim();
        const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        try {
          const parsed = new URL(withProto);
          if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            updates.destination_url = parsed.toString();
          }
        } catch {
          return NextResponse.json(
            { error: "URL destino inválida para la tarjeta NFC." },
            { status: 400 }
          );
        }
      }
      if (ex.patch.flow_mode) updates.flow_mode = ex.patch.flow_mode;
      if (typeof ex.patch.is_active === "boolean") {
        updates.is_active = ex.patch.is_active;
      }

      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: "No hubo cambios válidos para aplicar a la tarjeta." },
          { status: 400 }
        );
      }

      const { error } = await auth.ctx.supabase
        .from("nfc_tags")
        .update(updates)
        .eq("id", tag.id)
        .eq("org_id", auth.ctx.orgId);

      if (error) {
        return NextResponse.json(
          { error: "No se pudo actualizar la tarjeta NFC." },
          { status: 500 }
        );
      }

      revalidateTag(`nfc-tag:${tag.tag_code}`);

      return NextResponse.json({
        ok: true,
        executed: true,
        message: `Tarjeta NFC ${tag.tag_code} actualizada sin necesidad de regrabar el chip.`,
      });
    }

    if (ex.type === "update_booking") {
      const { data: profile } = await auth.ctx.supabase
        .from("digital_profiles")
        .select("id, handle, booking_config")
        .eq("org_id", auth.ctx.orgId)
        .limit(1)
        .maybeSingle();

      if (!profile || !isValidUuid(profile.id)) {
        return NextResponse.json(
          { error: "Aún no tienes un perfil digital creado." },
          { status: 404 }
        );
      }

      const currentCfg = normalizeBookingConfig(profile.booking_config);
      const nextCfg = {
        ...currentCfg,
        ...(ex.patch.title?.trim() ? { title: ex.patch.title.trim().slice(0, 80) } : {}),
        ...(typeof ex.patch.duration_min === "number"
          ? { durationMin: ex.patch.duration_min }
          : {}),
        ...(typeof ex.patch.start_hour === "number"
          ? { startHour: ex.patch.start_hour }
          : {}),
        ...(typeof ex.patch.end_hour === "number"
          ? { endHour: ex.patch.end_hour }
          : {}),
      };

      const updates: Partial<DigitalProfileRow> = {
        booking_config: nextCfg as unknown as Record<string, unknown>,
      };
      if (typeof ex.patch.booking_enabled === "boolean") {
        updates.booking_enabled = ex.patch.booking_enabled;
      }

      const { error } = await auth.ctx.supabase
        .from("digital_profiles")
        .update(updates)
        .eq("id", profile.id)
        .eq("org_id", auth.ctx.orgId);

      if (error) {
        return NextResponse.json(
          { error: "No se pudo actualizar la configuración de agenda." },
          { status: 500 }
        );
      }

      revalidateTag(`profile:${profile.handle}`);
      revalidatePath(`/u/${profile.handle}`);

      return NextResponse.json({
        ok: true,
        executed: true,
        message: "Agenda de reuniones actualizada en tu perfil digital.",
      });
    }

    if (ex.type === "create_lead") {
      const cleanName = ex.lead.full_name?.trim().slice(0, 120);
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
          phone: ex.lead.phone?.trim().slice(0, 40) || null,
          email: ex.lead.email ? normalizeEmail(ex.lead.email) : null,
          company: ex.lead.company?.trim().slice(0, 120) || null,
          notes: ex.lead.notes?.trim().slice(0, 500) || null,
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
        message: `Contacto "${created.full_name}" guardado en tu CRM.`,
        lead: created,
      });
    }

    if (ex.type === "update_lead_stage") {
      if (!isValidUuid(ex.lead_id)) {
        return NextResponse.json({ error: "lead_id inválido." }, { status: 400 });
      }
      const { error } = await auth.ctx.supabase
        .from("crm_leads")
        .update({ stage: ex.stage })
        .eq("id", ex.lead_id)
        .eq("org_id", auth.ctx.orgId);

      if (error) {
        return NextResponse.json(
          { error: "No se pudo actualizar la etapa del contacto." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        executed: true,
        message: `Etapa actualizada a "${ex.stage}".`,
      });
    }

    return NextResponse.json({ error: "Acción no soportada." }, { status: 400 });
  }

  // Natural language command planning (strictly scoped to Chads SaaS)
  const auth = await authorizeAiRequest(body?.org_id, {
    billingTier: "included_config",
  });
  if (!auth.ok) return auth.response;

  const userPrompt = body?.prompt?.trim().slice(0, 400) ?? "";
  if (userPrompt.length < 2) {
    return NextResponse.json(
      { error: "Escribe qué quieres configurar en tu cuenta de Chads." },
      { status: 400 }
    );
  }

  const [{ data: profile }, { data: leads }, { data: tags }] = await Promise.all([
    auth.ctx.supabase
      .from("digital_profiles")
      .select(
        "handle, display_name, job_title, company_name, bio, phone, whatsapp, website_url, theme_style, accent_color, booking_enabled, ai_concierge_enabled"
      )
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
      .limit(10),
  ]);

  const leadsSummary = (leads ?? [])
    .map(
      (l) =>
        `id=${l.id} | ${l.full_name} (${l.company ?? "sin empresa"}) | tel=${l.phone ?? "n/a"} | etapa=${l.stage} | nota=${(l.notes ?? "").slice(0, 60)}`
    )
    .join("\n");

  const tagsSummary = (tags ?? [])
    .map(
      (t) =>
        `${t.tag_code} (${t.is_active ? "activa" : "pausada"}, modo=${t.flow_mode}, destino=${t.destination_url})`
    )
    .join("\n");

  try {
    const result = await generateText({
      model: auth.ctx.ai.model,
      output: Output.object({ schema: CommandPlanSchema }),
      maxOutputTokens: 450,
      temperature: 0.2,
      prompt: [
        "Eres el Agente Operativo oficial de chads.mx (SaaS de tarjetas NFC, perfil digital, agenda y CRM).",
        "REGLAS ESTRICTAS DE ALCANCE Y COSTO:",
        "1. SOLO ayudas a configurar y operar el SaaS de Chads: editar perfil digital (bio, tema, color, datos), configurar tarjetas NFC (destino, modo, pausar/activar), configurar agenda, dar de alta/mover/buscar contactos en el CRM o navegar por el panel.",
        "2. Si el usuario pide algo AJENO a Chads (tareas escolares, recetas, código general, chistes, noticias, resúmenes externos, asesoría legal/médica, etc.), responde OBLIGATORIAMENTE intent='out_of_scope' y en reply di amablemente que solo estás habilitado para configurar y operar su cuenta de Chads.",
        "3. Si el usuario pide redacción comercial de seguimiento (WhatsApp/correo para un prospecto) o análisis estratégico/reporte ejecutivo avanzado de ventas, usa intent='pro_query' (esto corresponde al paquete de Consultas Adicionales IA).",
        "4. Nunca inventes leads, teléfonos ni códigos de tarjeta que no aparezcan en el contexto.",
        `Organización: ${auth.ctx.orgName} (Plan: ${auth.ctx.planTier})`,
        profile
          ? `Perfil actual: handle=/u/${profile.handle} | nombre="${profile.display_name}" | puesto="${profile.job_title ?? ""}" | empresa="${profile.company_name ?? ""}" | tema=${profile.theme_style} | color=${profile.accent_color} | agenda=${profile.booking_enabled ? "activa" : "inactiva"} | concierge=${profile.ai_concierge_enabled ? "activo" : "inactivo"} | bio="${profile.bio ?? ""}"`
          : "Perfil actual: aún sin configurar.",
        tagsSummary ? `Tarjetas NFC:\n${tagsSummary}` : "Tarjetas NFC: ninguna registrada aún.",
        leadsSummary ? `Últimos leads en CRM:\n${leadsSummary}` : "CRM: sin leads aún.",
        `\nInstrucción del usuario:\n"${userPrompt}"`,
      ].join("\n"),
    });

    const plan = result.output;

    // Enforce Paid Add-on gate if the user requested an extra commercial/analytics query
    if (plan.intent === "pro_query" && !auth.ctx.quota.pro.allowed) {
      return NextResponse.json({
        ok: true,
        requires_addon: true,
        addon_price_mxn: AI_PRO_ADDON_PRICE_MXN,
        plan: {
          ...plan,
          whatsapp_draft: null,
          reply: `Las consultas adicionales (redacción comercial y análisis avanzado) requieren Chads AI Pro (+$${AI_PRO_ADDON_PRICE_MXN} MXN/mes · 500 consultas extra). Tu configuración del SaaS sigue incluida sin costo.`,
        },
        matched_leads: [],
        whatsapp_url: null,
        quota: auth.ctx.quota,
      });
    }

    const billingTier =
      plan.intent === "pro_query" ? "paid_addon" : "included_config";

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
        billingTier,
        model: auth.ctx.ai.modelId,
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        totalTokens: result.usage?.totalTokens,
      });
    });

    const nextQuota = {
      ...auth.ctx.quota,
      config:
        billingTier === "included_config"
          ? {
              ...auth.ctx.quota.config,
              used: auth.ctx.quota.config.used + 1,
              remaining: Math.max(0, auth.ctx.quota.config.remaining - 1),
            }
          : auth.ctx.quota.config,
      pro:
        billingTier === "paid_addon"
          ? {
              ...auth.ctx.quota.pro,
              used: auth.ctx.quota.pro.used + 1,
              remaining: Math.max(0, auth.ctx.quota.pro.remaining - 1),
            }
          : auth.ctx.quota.pro,
    };

    return NextResponse.json({
      ok: true,
      billing_tier: billingTier,
      requires_addon: false,
      plan,
      matched_leads: matchedLeads,
      whatsapp_url: whatsappUrl,
      quota: nextQuota,
    });
  } catch (error) {
    console.error("[api/ai/command] Error:", error);
    return NextResponse.json(
      { error: "No pudimos procesar tu instrucción con Gemini en este momento." },
      { status: 500 }
    );
  }
}
