import { NextRequest, NextResponse } from "next/server";
import {
  formatPostAsMarkdown,
  getPublishedBlogPostBySlug,
  getPublishedBlogPosts,
} from "@/lib/blog/posts";
import { PLAN_CONFIG, PLAN_TIERS } from "@/lib/plans/entitlements";

export const dynamic = "force-dynamic";

function markdownResponse(body: string, status = 200) {
  return new NextResponse(body, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control":
        status === 200
          ? "public, s-maxage=300, stale-while-revalidate=3600"
          : "no-store",
    },
  });
}

export async function GET(request: NextRequest) {
  const rawPath = request.nextUrl.searchParams.get("path") ?? "/";
  const cleanPath =
    rawPath.length > 1 && rawPath.endsWith("/")
      ? rawPath.slice(0, -1)
      : rawPath;

  // 1. Homepage (/)
  if (cleanPath === "/" || cleanPath === "") {
    const posts = await getPublishedBlogPosts();
    const plansMd = PLAN_TIERS.map((tier) => {
      const p = PLAN_CONFIG[tier];
      return `### ${p.name} — ${p.priceLabel}\n- **Ideal para:** ${p.audience}\n- **Resumen:** ${p.tagline}\n${p.highlights.map((h) => `- ${h}`).join("\n")}`;
    }).join("\n\n");

    const postsMd = posts
      .map(
        (p) =>
          `- [${p.title}](https://chads.mx/blog/${p.slug}) — ${p.quick_answer}`
      )
      .join("\n");

    const body = `# chads.mx — Una tarjeta inició la era digital. Esta la simplifica.

Un *chad* era el diminuto recorte que encendía las primeras computadoras. Hoy, **Chads** convierte una sola tarjeta NFC en tu perfil digital, tu CRM y tus ventas — sin volver a reimprimir jamás.

**Chads: simple, sencillo, sin complicaciones.**

## Planes y precios en México (MXN)

${plansMd}

## Enlaces principales

- [Configurar y comprar hardware NFC](https://chads.mx/store)
- [Crear cuenta gratis (Chad Free)](https://chads.mx/register?plan=free)
- [Blog y análisis de costos](https://chads.mx/blog)
- [Nosotros](https://chads.mx/about) | [Contacto](https://chads.mx/contact) | [Aviso de Privacidad](https://chads.mx/privacy)
- [Índice para agentes IA (/llms.txt)](https://chads.mx/llms.txt)

## Guías recientes del Blog

${postsMd}
`;
    return markdownResponse(body, 200);
  }

  // 2. Blog index (/blog)
  if (cleanPath === "/blog") {
    const posts = await getPublishedBlogPosts();
    const body = `# Blog de chads.mx — Guías de Tarjetas NFC, Costos y Retail Omnicanal

${posts
  .map(
    (p) =>
      `## [${p.title}](https://chads.mx/blog/${p.slug})\n*${p.category} · ${p.reading_time_min} min*\n\n${p.quick_answer}\n`
  )
  .join("\n")}
---
- [Índice para agentes IA](https://chads.mx/llms.txt)
- [Sitemap XML](https://chads.mx/sitemap.xml)
`;
    return markdownResponse(body, 200);
  }

  // 3. Single Blog Article (/blog/[slug])
  if (cleanPath.startsWith("/blog/")) {
    const slug = cleanPath.slice("/blog/".length).split("/")[0];
    const post = await getPublishedBlogPostBySlug(slug);
    if (post) {
      return markdownResponse(formatPostAsMarkdown(post), 200);
    }
  }

  // 4. Store (/store)
  if (cleanPath === "/store") {
    const body = `# Tienda y Configurador NFC — chads.mx

Configura tu plan y dispositivos CHADS con envío a todo México y facturación CFDI 4.0:

- **Chad Solo ($99 MXN/mes o $990/año):** Tarjeta física ($499 MXN, incluye 1er mes) o Llavero ($399 MXN) + CRM basado en registros + 50 escaneos IA/mes + personalización opcional (+$149 MXN) → https://chads.mx/store?plan=solo
- **Chad Teams ($890 MXN/mes o $8,900/año):** Operación con diseño para Expos, Restaurantes, Mostrador o Networking · desde 10 tarjetas ($4,490 MXN) o llaveros ($3,990 MXN) → https://chads.mx/store?plan=teams
- **Chads Enterprise (A la medida):** Proyectos +50 tarjetas o tiendas físicas con Shopify/Tiendanube → https://chads.mx/contact
`;
    return markdownResponse(body, 200);
  }

  // 5. Trust Anchor pages (/about, /contact, /privacy)
  if (cleanPath === "/about") {
    return markdownResponse(
      `# Sobre chads.mx\n\nChads es una plataforma tecnológica mexicana con sede en Monterrey, Nuevo León, diseñada para transformar interacciones físicas en datos digitales accionables mediante tarjetas de presentación digitales, hardware NFC (tarjetas, llaveros y Mini Tótems), Mini CRM y atribución omnicanal para Shopify y Tiendanube.\n\n- Sitio: https://chads.mx\n- Contacto: hola@chads.mx\n- Guías: https://chads.mx/blog\n`,
      200
    );
  }

  if (cleanPath === "/contact") {
    return markdownResponse(
      `# Contacto — chads.mx\n\n- Correo general y soporte: hola@chads.mx\n- Ventas B2B y Enterprise (Teams / A la medida): hola@chads.mx\n- Ubicación: Monterrey, Nuevo León, México\n- Horario de atención: Lunes a Viernes, 9:00 a 18:00 CST\n- Facturación CFDI 4.0 incluida en todos los pedidos.\n`,
      200
    );
  }

  if (cleanPath === "/privacy") {
    return markdownResponse(
      `# Aviso de Privacidad — chads.mx\n\nChads México protege los datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP). Los datos proporcionados en perfiles digitales, formularios de contacto y pedidos se utilizan exclusivamente para operar la plataforma, entregar envíos y emitir facturación CFDI 4.0.\n\nPara ejercer derechos ARCO escribe a privacidad@chads.mx.\n`,
      200
    );
  }

  // 6. Agent-Friendly 404 (HTTP 404 + helpful Markdown body + links)
  const notFoundMd = `# 404 — Página no encontrada en chads.mx

La ruta solicitada (\`${cleanPath}\`) no existe en **chads.mx**.

Puedes explorar nuestros recursos oficiales en formato legible para humanos y agentes IA:

- [Inicio y Planes de chads.mx](https://chads.mx/)
- [Guía completa para agentes IA (/llms.txt)](https://chads.mx/llms.txt)
- [Blog y análisis de costos NFC vs. papel](https://chads.mx/blog)
- [Sitemap XML](https://chads.mx/sitemap.xml)
- [Contacto](https://chads.mx/contact)
`;

  return markdownResponse(notFoundMd, 404);
}
