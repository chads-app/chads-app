import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import { BlogMarkdown } from "@/lib/blog/markdown";
import {
  getPublishedBlogPostBySlug,
  getPublishedBlogPosts,
} from "@/lib/blog/posts";
import { PLAN_CONFIG } from "@/lib/plans/entitlements";

export const revalidate = 300;

interface BlogArticleProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: BlogArticleProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBlogPostBySlug(slug);
  if (!post) {
    return { title: "Artículo no encontrado | chads.mx" };
  }

  const canonical = `https://chads.mx/blog/${post.slug}`;
  return {
    title: `${post.title} | chads.mx`,
    description: post.quick_answer.slice(0, 160),
    keywords: post.keywords,
    alternates: {
      canonical,
      types: {
        "text/markdown": `https://chads.mx/blog/${post.slug}/raw`,
      },
    },
    openGraph: {
      type: "article",
      url: canonical,
      title: post.title,
      description: post.quick_answer,
      publishedTime: post.published_at,
      authors: [post.author_name],
      images: [
        { url: post.cover_image, width: 1280, height: 720, alt: post.title },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.quick_answer.slice(0, 160),
      images: [post.cover_image],
    },
  };
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default async function BlogArticlePage({ params }: BlogArticleProps) {
  const { slug } = await params;
  const [post, allPosts] = await Promise.all([
    getPublishedBlogPostBySlug(slug),
    getPublishedBlogPosts(),
  ]);

  if (!post) {
    notFound();
  }

  const related = allPosts.filter((p) => p.slug !== post.slug).slice(0, 2);
  const plan = PLAN_CONFIG[post.cta_plan] ?? PLAN_CONFIG.solo;
  const ctaHref =
    post.cta_plan === "free"
      ? "/register?plan=free"
      : `/store?plan=${post.cta_plan}`;

  const canonical = `https://chads.mx/blog/${post.slug}`;

  // Rich JSON-LD for Google + AI Search Engines (Article + FAQPage + BreadcrumbList)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.title,
      description: post.quick_answer,
      image: `https://chads.mx${post.cover_image}`,
      datePublished: post.published_at,
      dateModified: post.published_at,
      author: {
        "@type": "Organization",
        name: post.author_name,
        url: "https://chads.mx",
      },
      publisher: {
        "@type": "Organization",
        name: "chads.mx",
        url: "https://chads.mx",
        logo: {
          "@type": "ImageObject",
          url: "https://chads.mx/chads-logo.png",
        },
      },
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonical,
      },
      keywords: post.keywords.join(", "),
      inLanguage: "es-MX",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Inicio",
          item: "https://chads.mx",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: "https://chads.mx/blog",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: post.title,
          item: canonical,
        },
      ],
    },
    ...(post.faqs.length > 0
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: post.faqs.map((faq) => ({
              "@type": "Question",
              name: faq.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: faq.answer,
              },
            })),
          },
        ]
      : []),
  ];

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* Shared Chads Top Nav */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-[14px] md:flex">
            <Link
              href="/#que-es"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
              Inicio
            </Link>
            <Link
              href="/#precios"
              className="text-slate-600 transition-colors hover:text-[#111111]"
            >
              Precios
            </Link>
            <Link href="/blog" className="font-bold text-[#FF5500]">
              Blog
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-bold text-[#111111] hover:bg-slate-50"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/#precios"
              className="rounded-lg bg-[#FF5500] px-4 py-2 text-[13px] font-bold text-white shadow-[0_6px_20px_-6px_rgba(255,85,0,0.65)] hover:bg-[#E64D00]"
            >
              Solicitar Tarjeta
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Back Link */}
        <div className="mb-6">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-600 hover:text-[#111111]"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al Blog
          </Link>
        </div>

        {/* Main Editorial Article Container */}
        <article className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.14)] sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />

          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <span className="rounded-full bg-[#FFF5F0] px-3 py-0.5 font-bold text-[#FF5500]">
              {post.category}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-slate-500">
              <Clock className="h-3.5 w-3.5" />
              {post.reading_time_min} min de lectura
            </span>
            <span className="text-slate-400">
              {formatDate(post.published_at)} · {post.author_name}
            </span>
          </div>

          <h1 className="mt-4 text-[30px] font-black leading-[1.1] tracking-[-0.03em] text-[#111111] sm:text-[40px]">
            {post.title}
          </h1>

          {post.subtitle ? (
            <p className="mt-3 text-[17px] leading-relaxed text-slate-600">
              {post.subtitle}
            </p>
          ) : null}

          {/* Editorial 16:9 Cover Image */}
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFC]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.cover_image}
              alt={post.title}
              className="aspect-[16/9] w-full object-cover"
            />
          </div>

          {/* GEO Direct Answer / TL;DR Box */}
          <div className="mt-7 rounded-2xl border border-[#FFD6C2] bg-[#FFF5F0] p-5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
              <Sparkles className="h-3.5 w-3.5" />
              Respuesta rápida
            </p>
            <p className="mt-2 text-[15px] font-bold leading-relaxed text-[#111111]">
              {post.quick_answer}
            </p>
          </div>

          {/* Markdown Body (Tables, Lists, Headings, Quotes) */}
          <div className="mt-6">
            <BlogMarkdown content={post.content_md} />
          </div>

          {/* Structured FAQ Section (matches FAQPage JSON-LD) */}
          {post.faqs.length > 0 ? (
            <section className="mt-12 border-t border-slate-200 pt-8">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-[#FF5500]" />
                <h2 className="text-[22px] font-black tracking-[-0.02em] text-[#111111]">
                  Preguntas frecuentes
                </h2>
              </div>

              <div className="mt-5 space-y-4">
                {post.faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5"
                  >
                    <h3 className="text-[15.5px] font-black text-[#111111]">
                      {faq.question}
                    </h3>
                    <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Contextual High-Converting Plan CTA */}
          <div className="relative mt-12 overflow-hidden rounded-2xl bg-[#111111] p-7 text-white">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#FF5500]/25 blur-3xl"
            />
            <div className="relative flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div className="max-w-lg">
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
                  Recomendado · {plan.name}
                </p>
                <h3 className="mt-1.5 text-[22px] font-black tracking-[-0.02em] text-white">
                  Pasa del papel al toque NFC en 2 minutos.
                </h3>
                <p className="mt-1.5 text-[14px] text-slate-300">
                  {plan.tagline}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href={ctaHref}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-5 py-3 text-[13.5px] font-bold text-white shadow-[0_10px_24px_-6px_rgba(255,85,0,0.65)] hover:bg-[#E64D00]"
                >
                  <span>
                    {post.cta_plan === "free"
                      ? "Crear cuenta gratis"
                      : `Configurar ${plan.name}`}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </article>

        {/* Related Articles */}
        {related.length > 0 ? (
          <section className="mt-10 space-y-4">
            <h2 className="text-[18px] font-black text-[#111111]">
              Sigue leyendo
            </h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {related.map((item) => (
                <Link
                  key={item.slug}
                  href={`/blog/${item.slug}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-polaris transition-all hover:border-[#FF5500]/50"
                >
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-[#F8FAFC]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.cover_image}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5">
                    <span className="rounded-full bg-[#FFF5F0] px-2.5 py-0.5 text-[11px] font-bold text-[#FF5500]">
                      {item.category}
                    </span>
                    <h3 className="mt-2.5 text-[16px] font-black leading-snug text-[#111111] group-hover:text-[#FF5500]">
                      {item.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
