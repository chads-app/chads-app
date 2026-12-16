import { after, NextRequest, NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { authorizeAiRequest } from "@/lib/ai/auth";
import { fetchPublicWebsiteSnippet, recordAiUsage } from "@/lib/ai/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ProfileAutofillSchema = z.object({
  display_name: z.string().nullable().describe("Nombre completo o marca personal"),
  job_title: z.string().nullable().describe("Cargo o especialidad profesional breve"),
  company_name: z.string().nullable().describe("Nombre de la empresa o marca"),
  bio: z
    .string()
    .nullable()
    .describe("Biografía comercial clara y profesional en español, máximo 220 caracteres"),
  phone: z.string().nullable().describe("Teléfono en formato limpio si aparece"),
  whatsapp: z.string().nullable().describe("Número WhatsApp si aparece"),
  email: z.string().nullable().describe("Correo profesional si aparece"),
  website_url: z.string().nullable().describe("URL del sitio web si aparece"),
  website_label: z.string().nullable().describe("Etiqueta corta para el botón web (ej. Ver catálogo)"),
  social_links: z
    .array(
      z.object({
        label: z.string().describe("Ej. LinkedIn, Instagram, TikTok, Catálogo"),
        url: z.string().describe("URL completa iniciando con https://"),
      })
    )
    .max(5),
  ai_context: z
    .string()
    .nullable()
    .describe(
      "Resumen de servicios, propuesta de valor y preguntas frecuentes en máximo 450 caracteres para el Concierge IA"
    ),
  booking_title: z
    .string()
    .nullable()
    .describe("Título corto para una reunión inicial (ej. Asesoría de 30 min)"),
});

interface AutofillBody {
  org_id?: string;
  source_text?: string;
  website_url?: string;
  card_image_base64?: string;
}

const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as AutofillBody | null;
  const auth = await authorizeAiRequest(body?.org_id);
  if (!auth.ok) return auth.response;

  const sourceText = body?.source_text?.trim().slice(0, 1500) ?? "";
  const rawWebsiteUrl = body?.website_url?.trim().slice(0, 300) ?? "";
  const rawImage = body?.card_image_base64?.trim() ?? "";

  if (!sourceText && !rawWebsiteUrl && !rawImage) {
    return NextResponse.json(
      {
        error:
          "Ingresa tu sitio web, una descripción breve o sube una foto de tu tarjeta.",
      },
      { status: 400 }
    );
  }

  let websiteExcerpt = "";
  let resolvedWebsiteUrl: string | null = null;
  if (rawWebsiteUrl) {
    const fetched = await fetchPublicWebsiteSnippet(rawWebsiteUrl);
    if (fetched) {
      websiteExcerpt = fetched.text;
      resolvedWebsiteUrl = fetched.url;
    } else {
      resolvedWebsiteUrl = /^https?:\/\//i.test(rawWebsiteUrl)
        ? rawWebsiteUrl
        : `https://${rawWebsiteUrl}`;
    }
  }

  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image"; image: string; mediaType?: string }
  > = [
    {
      type: "text",
      text: [
        "Extrae y redacta un perfil digital profesional para una tarjeta NFC de chads.mx en español (México).",
        "Reglas estrictas:",
        "- NO inventes teléfonos, correos ni URLs que no estén en la entrada.",
        "- Redacta `bio` clara, directa y profesional (máximo 220 caracteres).",
        "- Redacta `ai_context` conciso con lo que hace el negocio para responder dudas de prospectos.",
        "- Devuelve null en campos sin información.",
        sourceText ? `\nDescripción proporcionada:\n${sourceText}` : "",
        resolvedWebsiteUrl ? `\nSitio web: ${resolvedWebsiteUrl}` : "",
        websiteExcerpt ? `\nTexto extraído del sitio web:\n${websiteExcerpt}` : "",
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
    userContent.push({
      type: "image",
      image: match[2],
      mediaType: `image/${ext}`,
    });
  }

  try {
    const result = await generateText({
      model: auth.ctx.ai.model,
      output: Output.object({ schema: ProfileAutofillSchema }),
      maxOutputTokens: 520,
      temperature: 0.3,
      messages: [{ role: "user", content: userContent }],
    });

    const draft = result.output;
    if (resolvedWebsiteUrl && !draft.website_url) {
      draft.website_url = resolvedWebsiteUrl;
    }

    after(async () => {
      await recordAiUsage({
        orgId: auth.ctx.orgId,
        userId: auth.ctx.userId,
        feature: "profile_autofill",
        model: auth.ctx.ai.modelId,
        inputTokens: result.usage?.inputTokens,
        outputTokens: result.usage?.outputTokens,
        totalTokens: result.usage?.totalTokens,
      });
    });

    return NextResponse.json({
      ok: true,
      draft,
      quota: {
        ...auth.ctx.quota,
        used: auth.ctx.quota.used + 1,
        remaining: Math.max(0, auth.ctx.quota.remaining - 1),
      },
    });
  } catch (error) {
    console.error("[api/ai/profile-autofill] Error:", error);
    return NextResponse.json(
      {
        error:
          "No pudimos procesar el autocompletado con Gemini en este momento. Intenta de nuevo.",
      },
      { status: 500 }
    );
  }
}
