import { after, NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { authorizeAiRequest } from "@/lib/ai/auth";
import { recordAiUsage } from "@/lib/ai/gemini";
import { normalizeEmail } from "@/lib/identity/normalize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CrmCaptureSchema = z.object({
  full_name: z.string().describe("Nombre completo del prospecto"),
  phone: z.string().nullable().describe("Teléfono o WhatsApp si aparece"),
  email: z.string().nullable().describe("Correo electrónico si aparece"),
  company: z.string().nullable().describe("Empresa o negocio si aparece"),
  prospect_role: z.string().nullable().describe("Puesto o cargo si aparece"),
  interest: z.string().nullable().describe("Producto, servicio o necesidad detectada (máx 100 chars)"),
  notes: z.string().nullable().describe("Resumen ejecutivo limpio de la nota (máx 260 chars)"),
  suggested_stage: z.enum(["new", "contacted", "followup"]).describe("Etapa sugerida en el CRM"),
  tags: z.array(z.string()).max(3).describe("Hasta 3 etiquetas cortas relevantes (ej. Expo, Mayorista)"),
});

interface CaptureBody {
  org_id?: string;
  raw_text?: string;
  card_image_base64?: string;
  save_immediately?: boolean;
}

const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as CaptureBody | null;
  const auth = await authorizeAiRequest(body?.org_id);
  if (!auth.ok) return auth.response;

  const rawText = body?.raw_text?.trim().slice(0, 1500) ?? "";
  const rawImage = body?.card_image_base64?.trim() ?? "";

  if (!rawText && !rawImage) {
    return NextResponse.json(
      { error: "Pega texto, un mensaje de WhatsApp o sube la foto de una tarjeta." },
      { status: 400 }
    );
  }

  const content: Array<
    | { type: "text"; text: string }
    | { type: "image"; image: string; mediaType?: string }
  > = [
    {
      type: "text",
      text: [
        "Extrae los datos estructurados de un prospecto comercial para un CRM B2B en español (México).",
        "No inventes teléfonos ni correos. Si no hay nombre claro, usa el nombre de la empresa o 'Prospecto sin nombre'.",
        rawText ? `\nTexto de entrada:\n${rawText}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
  ];

  if (rawImage) {
    const match = DATA_IMAGE_RE.exec(rawImage);
    if (!match || rawImage.length > 2_500_000) {
      return NextResponse.json(
        { error: "Imagen inválida o demasiado pesada (máximo ~1.8 MB)." },
        { status: 400 }
      );
    }
    const ext = match[1] === "jpg" ? "jpeg" : match[1];
    content.push({
      type: "image",
      image: match[2],
      mediaType: `image/${ext}`,
    });
  }

  try {
    const result = await generateText({
      model: auth.ctx.ai.model,
      output: Output.object({ schema: CrmCaptureSchema }),
      maxOutputTokens: 380,
      temperature: 0.2,
      messages: [{ role: "user", content }],
    });

    const extracted = result.output;
    let createdLead = null;

    if (body?.save_immediately) {
      const cleanEmail = extracted.email ? normalizeEmail(extracted.email) : null;
      const { data: inserted, error: insertError } = await auth.ctx.supabase
        .from("crm_leads")
        .insert({
          org_id: auth.ctx.orgId,
          full_name: extracted.full_name.trim().slice(0, 120) || "Prospecto",
          phone: extracted.phone?.trim().slice(0, 40) || null,
          email: cleanEmail,
          company: extracted.company?.trim().slice(0, 120) || null,
          prospect_role: extracted.prospect_role?.trim().slice(0, 100) || null,
          interest: extracted.interest?.trim().slice(0, 140) || null,
          notes: extracted.notes?.trim().slice(0, 600) || null,
          stage: extracted.suggested_stage,
          source: "manual",
          tags: extracted.tags.map((t) => t.trim().slice(0, 24)).filter(Boolean),
        })
        .select("*")
        .single();

      if (insertError) {
        return NextResponse.json(
          { error: "Se extrajeron los datos, pero no se pudo guardar el lead." },
          { status: 500 }
        );
      }
      createdLead = inserted;
    }

    after(async () => {
      await recordAiUsage({
        orgId: auth.ctx.orgId,
        userId: auth.ctx.userId,
        feature: "crm_capture",
        model: auth.ctx.ai.modelId,
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        totalTokens: result.usage?.totalTokens,
      });
    });

    return NextResponse.json({
      ok: true,
      extracted,
      lead: createdLead,
      quota: {
        ...auth.ctx.quota,
        used: auth.ctx.quota.used + 1,
        remaining: Math.max(0, auth.ctx.quota.remaining - 1),
      },
    });
  } catch (error) {
    console.error("[api/ai/crm-capture] Error:", error);
    return NextResponse.json(
      { error: "No pudimos extraer el contacto con Gemini en este momento." },
      { status: 500 }
    );
  }
}
