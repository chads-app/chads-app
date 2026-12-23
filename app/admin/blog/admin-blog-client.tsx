"use client";

import { useState, type FormEvent } from "react";
import {
  BookOpen,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import type { BlogPostRow, PlanTier } from "@/lib/types/database";

const CATEGORIES = [
  "Costos y ROI",
  "Guías",
  "Equipos B2B",
  "Retail Omnicanal",
  "Historia",
];

export function AdminBlogClient({
  userEmail,
  initialPosts,
}: {
  userEmail: string;
  initialPosts: BlogPostRow[];
}) {
  const [posts, setPosts] = useState<BlogPostRow[]>(initialPosts);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [category, setCategory] = useState("Guías");
  const [quickAnswer, setQuickAnswer] = useState("");
  const [contentMd, setContentMd] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [faqQ, setFaqQ] = useState("");
  const [faqA, setFaqA] = useState("");
  const [ctaPlan, setCtaPlan] = useState<PlanTier>("solo");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug: slug || undefined,
          subtitle: subtitle || null,
          category,
          quick_answer: quickAnswer,
          content_md: contentMd,
          keywords: keywordsText
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean),
          faqs:
            faqQ.trim() && faqA.trim()
              ? [{ question: faqQ.trim(), answer: faqA.trim() }]
              : [],
          cta_plan: ctaPlan,
          published: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: BlogPostRow;
        error?: string;
      };
      if (!res.ok || !data.post) {
        setError(data.error ?? "No se pudo publicar el artículo.");
        return;
      }

      setPosts((prev) => [data.post!, ...prev]);
      setTitle("");
      setSlug("");
      setSubtitle("");
      setQuickAnswer("");
      setContentMd("");
      setKeywordsText("");
      setFaqQ("");
      setFaqA("");
      setShowForm(false);
    } catch {
      setError("Error de red al guardar el artículo.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(post: BlogPostRow) {
    const nextPublished = !post.published;
    const res = await fetch(`/api/admin/blog/${post.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: nextPublished }),
    });
    if (res.ok) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, published: nextPublished } : p
        )
      );
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/blog/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== id));
    }
  }

  return (
    <PolarisShell
      activeNav="admin-blog"
      orgName="Chads Back Office"
      orgSlug="admin.chads.mx"
      planTier="omni"
      userEmail={userEmail}
      mode="live"
      headerTitle="Blog SEO & GEO Agéntico"
      headerMeta={`${posts.filter((p) => p.published).length} publicados`}
      headerStatus="Indexable por IA"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
              SEO · GEO · Agent-Ready
            </p>
            <h1 className="mt-1 text-[26px] font-black tracking-[-0.03em] text-[#111111]">
              Blog de chads.mx
            </h1>
            <p className="mt-1 text-[13.5px] text-slate-600">
              Cada artículo publicado actualiza automáticamente{" "}
              <code className="font-mono text-xs">/blog</code>,{" "}
              <code className="font-mono text-xs">/llms.txt</code>,{" "}
              <code className="font-mono text-xs">/sitemap.xml</code> y{" "}
              <code className="font-mono text-xs">/feed.xml</code>.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href="/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] hover:bg-slate-50"
            >
              <FileText className="h-3.5 w-3.5 text-[#FF5500]" />
              Ver /llms.txt
            </a>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#C2410C]"
            >
              <Plus className="h-3.5 w-3.5" />
              {showForm ? "Cerrar editor" : "Nuevo artículo GEO"}
            </button>
          </div>
        </div>

        {/* New GEO Article Form */}
        {showForm ? (
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-polaris"
          >
            <div className="flex items-center gap-2 text-sm font-black text-[#111111]">
              <Sparkles className="h-4 w-4 text-[#FF5500]" />
              Publicar artículo optimizado para Google e IA
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Cuánto cuesta una tarjeta NFC para equipos comerciales en México"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  Slug URL (opcional, se genera automático)
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="costo-tarjeta-nfc-equipos-mexico"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#111111]">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#111111]">
                    CTA Plan
                  </label>
                  <select
                    value={ctaPlan}
                    onChange={(e) => setCtaPlan(e.target.value as PlanTier)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="free">Chad Free</option>
                    <option value="solo">Chad Solo</option>
                    <option value="teams">Chad Teams</option>
                    <option value="omni">Chads Enterprise</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  Subtítulo
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Resumen editorial breve..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#FF5500]">
                  Respuesta rápida GEO (50–70 palabras citables por IA) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={quickAnswer}
                  onChange={(e) => setQuickAnswer(e.target.value)}
                  placeholder="Responde de forma directa con datos y cifras en MXN..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  Contenido Markdown (soporta ##, ###, tablas | |, listas y citas &gt;) *
                </label>
                <textarea
                  rows={8}
                  required
                  value={contentMd}
                  onChange={(e) => setContentMd(e.target.value)}
                  placeholder="## Sección 1&#10;Escribe tu guía aquí..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  Keywords (separadas por coma)
                </label>
                <input
                  type="text"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="tarjeta nfc mexico, tarjetas digitales empresas, costo tarjetas"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  FAQ destacada (Pregunta)
                </label>
                <input
                  type="text"
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                  placeholder="¿Cuánto cuesta...?"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#FF5500] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#111111]">
                  FAQ destacada (Respuesta)
                </label>
                <input
                  type="text"
                  value={faqA}
                  onChange={(e) => setFaqA(e.target.value)}
                  placeholder="Respuesta concisa..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#FF5500] focus:outline-none"
                />
              </div>
            </div>

            {error ? (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#FF5500] px-5 py-2 text-xs font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
              >
                {saving ? "Publicando..." : "Publicar ahora"}
              </button>
            </div>
          </form>
        ) : null}

        {/* Published Articles Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-polaris">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#111111]">
              <BookOpen className="h-4 w-4 text-[#FF5500]" />
              Artículos ({posts.length})
            </div>
            <a
              href="/blog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#FF5500] hover:underline"
            >
              Ver blog público
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="divide-y divide-slate-200/80">
            {posts.map((post) => (
              <div
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#FFF5F0] px-2.5 py-0.5 text-[11px] font-bold text-[#FF5500]">
                      {post.category}
                    </span>
                    <span
                      className={
                        post.published
                          ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700"
                          : "rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500"
                      }
                    >
                      {post.published ? "Publicado" : "Borrador"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-black text-[#111111]">
                    {post.title}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    /blog/{post.slug}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`/blog/${post.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-[#111111] hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Abrir
                  </a>
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(post)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {post.published ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Ocultar
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Publicar
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(post.id)}
                    className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                    aria-label="Eliminar artículo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PolarisShell>
  );
}
