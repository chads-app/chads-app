import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { isValidUuid } from "@/lib/nfc/crypto";
import type { BlogFaqItem, BlogPostRow, PlanTier } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as Partial<BlogPostRow> | null;
  if (!body) {
    return NextResponse.json({ error: "Cuerpo inválido." }, { status: 400 });
  }

  const updates: Partial<BlogPostRow> = {};
  if (typeof body.title === "string" && body.title.trim().length >= 5) {
    updates.title = body.title.trim();
  }
  if (typeof body.subtitle === "string" || body.subtitle === null) {
    updates.subtitle = body.subtitle?.trim() || null;
  }
  if (typeof body.category === "string" && body.category.trim()) {
    updates.category = body.category.trim();
  }
  if (typeof body.quick_answer === "string" && body.quick_answer.trim().length >= 20) {
    updates.quick_answer = body.quick_answer.trim();
  }
  if (typeof body.content_md === "string" && body.content_md.trim().length >= 40) {
    updates.content_md = body.content_md.trim();
  }
  if (Array.isArray(body.faqs)) {
    updates.faqs = (body.faqs as BlogFaqItem[])
      .filter((f) => f?.question?.trim() && f?.answer?.trim())
      .map((f) => ({ question: f.question.trim(), answer: f.answer.trim() }));
  }
  if (Array.isArray(body.keywords)) {
    updates.keywords = body.keywords.map((k) => k.trim()).filter(Boolean);
  }
  if (
    body.cta_plan === "free" ||
    body.cta_plan === "solo" ||
    body.cta_plan === "teams" ||
    body.cta_plan === "omni"
  ) {
    updates.cta_plan = body.cta_plan as PlanTier;
  }
  if (typeof body.published === "boolean") {
    updates.published = body.published;
  }

  const supabase = getSupabaseAdmin();
  const { data: post, error } = await supabase
    .from("blog_posts")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error || !post) {
    metric("admin.blog.updated", 1, { outcome: "db_error" });
    return NextResponse.json(
      { error: "No se pudo actualizar el artículo." },
      { status: 500 }
    );
  }

  revalidatePath("/blog");
  revalidatePath(`/blog/${post.slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");

  metric("admin.blog.updated", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, post });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("blog_posts").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "No se pudo eliminar el artículo." },
      { status: 500 }
    );
  }

  revalidatePath("/blog");
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");

  return NextResponse.json({ ok: true });
}
