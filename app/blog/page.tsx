import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import { getPublishedBlogPosts } from "@/lib/blog/posts";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Blog — Guías de Tarjetas NFC, Costos y Retail Omnicanal | chads.mx",
  description:
    "Análisis de costos reales en México, guías de tarjetas NFC, equipos comerciales B2B y atribución de ventas en Shopify y Tiendanube.",
  alternates: {
    canonical: "https://chads.mx/blog",
    types: {
      "application/rss+xml": "https://chads.mx/feed.xml",
    },
  },
};

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default async function BlogIndexPage() {
  const posts = await getPublishedBlogPosts();
  const [featured, ...rest] = posts;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Blog de chads.mx",
    url: "https://chads.mx/blog",
    description:
      "Guías prácticas, análisis de costos en MXN y estrategias de tarjetas digitales NFC, CRM y atribución retail en México.",
    publisher: {
      "@type": "Organization",
      name: "chads.mx",
      url: "https://chads.mx",
      logo: "https://chads.mx/chads-logo.png",
    },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: `https://chads.mx/blog/${post.slug}`,
      image: `https://chads.mx${post.cover_image}`,
      datePublished: post.published_at,
      description: post.quick_answer,
    })),
  };

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Shared Chads Top Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-[14px] md:flex"
          >
            <Link
              href="/#que-es"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Inicio
            </Link>
            <Link
              href="/#historia"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Historia
            </Link>
            <Link
              href="/#precios"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Precios
            </Link>
            <Link
              href="/blog"
              className="font-bold text-[#FF5500]"
            >
              Blog
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-bold text-[#111111] transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/#precios"
              className="rounded-lg bg-[#FF5500] px-4 py-2 text-[13px] font-bold text-white shadow-[0_6px_20px_-6px_rgba(255,85,0,0.65)] transition-all hover:bg-[#E64D00]"
            >
              Solicitar Tarjeta
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-5 py-12 sm:px-8 sm:py-16">
        {/* Editorial Blog Header */}
        <section className="max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD6C2] bg-[#FFF5F0] px-3 py-1 text-[11.5px] font-black uppercase tracking-[0.12em] text-[#FF5500]">
            <BookOpen className="h-3.5 w-3.5" />
            Blog &amp; Guías Chads México
          </span>
          <h1 className="text-[36px] font-black leading-[1.06] tracking-[-0.03em] text-[#111111] sm:text-[48px]">
            Datos reales sobre tarjetas NFC, ventas B2B y{" "}
            <span className="text-[#FF5500]">ahorro sin papel</span>.
          </h1>
          <p className="text-[16.5px] leading-relaxed text-slate-600">
            Comparativas con precios reales en pesos mexicanos, guías prácticas
            para equipos comerciales y estrategias para conectar tiendas físicas
            con tu e-commerce.
          </p>
        </section>

        {/* Featured Article (Cost Analysis with Editorial Cover!) */}
        {featured ? (
          <Link
            href={`/blog/${featured.slug}`}
            className="group relative grid overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-22px_rgba(15,23,42,0.14)] transition-all hover:-translate-y-0.5 hover:border-[#FF5500]/50 lg:grid-cols-12"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
            />
            <div className="relative aspect-[16/10] overflow-hidden bg-[#F8FAFC] lg:col-span-5 lg:aspect-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={featured.cover_image}
                alt={featured.title}
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>

            <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-3 text-[12px]">
                  <span className="rounded-full bg-[#FF5500] px-3 py-0.5 font-bold text-white">
                    Destacado · {featured.category}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    {featured.reading_time_min} min de lectura
                  </span>
                  <span className="text-slate-400">
                    {formatDate(featured.published_at)}
                  </span>
                </div>

                <h2 className="mt-4 text-[24px] font-black leading-[1.14] tracking-[-0.025em] text-[#111111] transition-colors group-hover:text-[#FF5500] sm:text-[30px]">
                  {featured.title}
                </h2>

                <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-slate-600">
                  {featured.quick_answer}
                </p>
              </div>

              <div className="mt-6 inline-flex items-center gap-2 text-[14px] font-black text-[#FF5500]">
                <span>Leer análisis completo con tablas en MXN</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </div>
          </Link>
        ) : null}

        {/* Remaining Articles Grid */}
        <section className="grid gap-6 md:grid-cols-2">
          {rest.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_10px_30px_-16px_rgba(15,23,42,0.1)] transition-all hover:-translate-y-0.5 hover:border-slate-300"
            >
              <div>
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-[#F8FAFC]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={post.cover_image}
                    alt={post.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>

                <div className="p-6">
                  <div className="flex flex-wrap items-center gap-2.5 text-[11.5px]">
                    <span className="rounded-full bg-[#FFF5F0] px-2.5 py-0.5 font-bold text-[#FF5500]">
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-slate-400">
                      <Clock className="h-3 w-3" />
                      {post.reading_time_min} min
                    </span>
                    <span className="text-slate-400">
                      {formatDate(post.published_at)}
                    </span>
                  </div>

                  <h3 className="mt-3 text-[19px] font-black leading-snug tracking-[-0.02em] text-[#111111] transition-colors group-hover:text-[#FF5500]">
                    {post.title}
                  </h3>

                  <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-slate-600">
                    {post.subtitle || post.quick_answer}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-6">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#111111] group-hover:text-[#FF5500]">
                  <span>Leer guía</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </section>

      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 px-5 text-center sm:px-8">
          <ChadsLogo variant="lockup" size="xs" />
          <p className="text-[13px] text-slate-600">
            <span className="mx-1.5 text-slate-300">•</span>
            <span>Chads: simple, sencillo, sin complicaciones</span>
            <span className="mx-2.5 text-slate-300">•</span>
            <span className="font-bold text-[#111111]">
              chads<span className="text-[#FF5500]">.</span>mx
            </span>
          </p>
        </div>
      </footer>
    </div>
  );
}
