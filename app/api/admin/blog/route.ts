import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import type { BlogFaqItem, PlanTier } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function slugify(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

interface BlogCreateBody {
  slug?: string;
  title?: string;
  subtitle?: string | null;
  category?: string;
  quick_answer?: string;
  content_md?: string;
  faqs?: BlogFaqItem[];
  keywords?: string[];
  author_name?: string;
  reading_time_min?: number;
  cta_plan?: PlanTier;
  published?: boolean;
}

export async function GET() {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("blog_posts")
    .select("*")
    .order("published_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "No se pudieron cargar los artículos." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, posts: data ?? [] });
}

export async function POST(request: NextRequest) {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as BlogCreateBody | null;
  const title = (body?.title ?? "").trim();
  const quickAnswer = (body?.quick_answer ?? "").trim();
  const contentMd = (body?.content_md ?? "").trim();
  const slug = slugify(body?.slug?.trim() || title);

  if (title.length < 5 || quickAnswer.length < 20 || contentMd.length < 40 || !slug) {
    return NextResponse.json(
      {
        error:
          "Completa título, respuesta rápida (GEO) y contenido en Markdown.",
      },
      { status: 400 }
    );
  }

  const ctaPlan: PlanTier =
    body?.cta_plan === "free" ||
    body?.cta_plan === "solo" ||
    body?.cta_plan === "teams" ||
    body?.cta_plan === "omni"
      ? body.cta_plan
      : "solo";

  const faqs = Array.isArray(body?.faqs)
    ? body.faqs
        .filter((f) => f?.question?.trim() && f?.answer?.trim())
        .map((f) => ({
          question: f.question.trim(),
          answer: f.answer.trim(),
        }))
    : [];

  const keywords = Array.isArray(body?.keywords)
    ? body.keywords.map((k) => k.trim()).filter(Boolean).slice(0, 15)
    : [];

  const readingTime = Math.max(
    1,
    Math.min(
      30,
      Number(body?.reading_time_min) ||
        Math.max(2, Math.round(contentMd.split(/\s+/).length / 190))
    )
  );

  const supabase = getSupabaseAdmin();
  const { data: post, error } = await supabase
    .from("blog_posts")
    .insert({
      slug,
      title,
      subtitle: body?.subtitle?.trim() || null,
      category: body?.category?.trim() || "Guías",
      quick_answer: quickAnswer,
      content_md: contentMd,
      faqs,
      keywords,
      author_name: body?.author_name?.trim() || session.admin.full_name || "Equipo Chads",
      reading_time_min: readingTime,
      cta_plan: ctaPlan,
      published: body?.published !== false,
      published_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  if (error || !post) {
    metric("admin.blog.created", 1, { outcome: "db_error" });
    return NextResponse.json(
      {
        error:
          error?.code === "23505"
            ? `El slug /blog/${slug} ya existe.`
            : "No se pudo guardar el artículo.",
      },
      { status: error?.code === "23505" ? 409 : 500 }
    );
  }

  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");

  metric("admin.blog.created", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, post }, { status: 201 });
}
