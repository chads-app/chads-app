import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { BlogFaqItem, BlogPostRow, PlanTier } from "@/lib/types/database";
import { SEED_BLOG_POSTS, type SeedBlogPost } from "./seed-posts";

export type PublicBlogPost = Omit<BlogPostRow, "id" | "created_at" | "updated_at"> & {
  id: string;
  cover_image: string;
};

const KNOWN_COVER_SLUGS = new Set([
  "costo-tarjeta-nfc-vs-tarjetas-de-papel-mexico",
  "tarjetas-de-presentacion-nfc-mexico-guia-2026",
  "como-dejar-de-reimprimir-tarjetas-equipos-ventas",
  "atribuir-ventas-online-shopify-tiendanube-tienda-fisica",
  "que-es-un-chad-tarjetas-perforadas-a-nfc",
]);

export function resolveBlogCover(slug: string): string {
  return KNOWN_COVER_SLUGS.has(slug) ? `/blog/${slug}.jpg` : "/chads-og.jpg";
}

function normalizePlan(raw: string | null | undefined): PlanTier {
  if (raw === "free" || raw === "solo" || raw === "teams" || raw === "omni") {
    return raw;
  }
  return "solo";
}

function normalizeFaqs(raw: unknown): BlogFaqItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is BlogFaqItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as BlogFaqItem).question === "string" &&
        typeof (item as BlogFaqItem).answer === "string"
    )
    .map((item) => ({
      question: item.question.trim(),
      answer: item.answer.trim(),
    }))
    .filter((item) => item.question && item.answer);
}

function seedToPublic(seed: SeedBlogPost): PublicBlogPost {
  return {
    id: `seed-${seed.slug}`,
    slug: seed.slug,
    title: seed.title,
    subtitle: seed.subtitle,
    category: seed.category,
    quick_answer: seed.quick_answer,
    content_md: seed.content_md,
    faqs: seed.faqs,
    keywords: seed.keywords,
    author_name: seed.author_name,
    reading_time_min: seed.reading_time_min,
    cta_plan: seed.cta_plan,
    published: true,
    published_at: seed.published_at,
    cover_image: resolveBlogCover(seed.slug),
  };
}

function rowToPublic(row: BlogPostRow): PublicBlogPost {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    category: row.category,
    quick_answer: row.quick_answer,
    content_md: row.content_md,
    faqs: normalizeFaqs(row.faqs),
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    author_name: row.author_name || "Equipo Chads",
    reading_time_min: row.reading_time_min || 5,
    cta_plan: normalizePlan(row.cta_plan),
    published: row.published,
    published_at: row.published_at,
    cover_image: resolveBlogCover(row.slug),
  };
}

export async function getPublishedBlogPosts(): Promise<PublicBlogPost[]> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("published", true)
      .order("published_at", { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map(rowToPublic);
    }
  } catch {
    // Graceful fallback when Supabase is unreachable during static build or local offline preview
  }

  return SEED_BLOG_POSTS.map(seedToPublic);
}

export async function getPublishedBlogPostBySlug(
  slug: string
): Promise<PublicBlogPost | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("blog_posts")
      .select("*")
      .eq("slug", cleanSlug)
      .eq("published", true)
      .maybeSingle();

    if (!error && data) {
      return rowToPublic(data);
    }
  } catch {
    // fallback below
  }

  const seed = SEED_BLOG_POSTS.find((p) => p.slug === cleanSlug);
  return seed ? seedToPublic(seed) : null;
}

export function formatPostAsMarkdown(post: PublicBlogPost): string {
  const lines: string[] = [
    `# ${post.title}`,
    "",
    `> **URL:** https://chads.mx/blog/${post.slug}`,
    `> **Categoría:** ${post.category} | **Autor:** ${post.author_name} | **Publicado:** ${post.published_at.slice(0, 10)}`,
    "",
    "## Respuesta rápida",
    "",
    post.quick_answer,
    "",
    post.content_md,
  ];

  if (post.faqs.length > 0) {
    lines.push("", "## Preguntas frecuentes", "");
    for (const faq of post.faqs) {
      lines.push(`### ${faq.question}`, "", faq.answer, "");
    }
  }

  lines.push(
    "---",
    "Publicado por chads.mx — Tarjetas digitales, hardware NFC (tarjetas, llaveros, Mini Tótem), CRM y atribución retail en México.",
    "Planes y compra: https://chads.mx/#precios | Registro gratis: https://chads.mx/register?plan=free"
  );

  return lines.join("\n");
}
