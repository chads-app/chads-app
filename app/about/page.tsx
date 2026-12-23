import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, ShieldCheck, Sparkles, Users } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";

export const metadata: Metadata = {
  title: "Nosotros — Historia y misión de chads.mx",
  description:
    "Conoce a chads.mx: la plataforma mexicana de tarjetas digitales NFC, gestión comercial para equipos B2B y atribución phygital para marcas retail D2C, nacida en Monterrey, Nuevo León.",
  alternates: {
    canonical: "https://chads.mx/about",
  },
  openGraph: {
    title: "Nosotros | chads.mx",
    description:
      "Transformamos la identidad física en resultados medibles: tarjetas NFC sin reimpresiones, CRM compartido para equipos y atribución phygital en México.",
    url: "https://chads.mx/about",
    type: "website",
    siteName: "chads.mx",
    locale: "es_MX",
  },
};

const PILLARS = [
  {
    icon: Sparkles,
    title: "Precisión sin fricción",
    description:
      "Nacimos inspirados en los chads originales: la pequeña perforación que daba instrucciones exactas a las primeras computadoras. Hoy aplicamos esa misma exactitud al mundo comercial con tecnología NFC sin apps y actualización instantánea.",
  },
  {
    icon: Users,
    title: "Diseñado para equipos reales",
    description:
      "Desde profesionistas independientes hasta fuerzas de ventas B2B con decenas de ejecutivos y marcas D2C con tiendas físicas. Cada toque NFC se convierte en un contacto guardado, un lead en tu CRM o una venta atribuida.",
  },
  {
    icon: ShieldCheck,
    title: "Infraestructura mexicana y facturación CFDI 4.0",
    description:
      "Operamos desde Monterrey, Nuevo León, con precios transparentes en pesos mexicanos (MXN), envíos rastreables a todo el país, personalización corporativa y soporte humano directo.",
  },
];

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: "Nosotros — chads.mx",
    url: "https://chads.mx/about",
    mainEntity: {
      "@type": "Organization",
      name: "chads.mx",
      url: "https://chads.mx",
      logo: "https://chads.mx/chads-logo.png",
      email: "hola@chads.mx",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Monterrey",
        addressRegion: "Nuevo León",
        addressCountry: "MX",
      },
    },
  };

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-[14px] md:flex"
          >
            <Link href="/" className="text-slate-600 transition-colors hover:text-[#111111]">
              Inicio
            </Link>
            <Link href="/#precios" className="text-slate-600 transition-colors hover:text-[#111111]">
              Precios
            </Link>
            <Link href="/blog" className="text-slate-600 transition-colors hover:text-[#111111]">
              Blog
            </Link>
            <Link href="/about" className="font-bold text-[#FF5500]">
              Nosotros
            </Link>
            <Link href="/contact" className="text-slate-600 transition-colors hover:text-[#111111]">
              Contacto
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="hidden text-[14px] font-bold text-[#111111] transition-colors hover:text-[#FF5500] sm:inline-block"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/store?plan=solo"
              className="inline-flex items-center rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13.5px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,85,0,0.6)] transition-all hover:bg-[#C2410C]"
            >
              Solicitar Tarjeta
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        <section className="max-w-3xl">
          <p className="text-[12px] font-black uppercase tracking-[0.16em] text-[#FF5500]">
            Sobre chads.mx
          </p>
          <h1 className="mt-3 text-[36px] font-black leading-[1.08] tracking-[-0.03em] text-[#111111] sm:text-[48px]">
            Convertimos cada encuentro físico en un dato que hace crecer tu negocio.
          </h1>
          <p className="mt-5 text-[17px] leading-[1.7] text-slate-600">
            <strong>chads.mx</strong> es una plataforma tecnológica mexicana dedicada a la
            identidad digital NFC, la captura de prospectos B2B y la atribución phygital para
            marcas de retail y comercio electrónico. Creemos que el software comercial debe ser
            simple, sencillo y sin complicaciones.
          </p>
        </section>

        {/* Origin Story */}
        <section className="mt-12 rounded-3xl border border-slate-200/90 bg-white p-8 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.08)] sm:p-10">
          <h2 className="text-[24px] font-black tracking-[-0.02em] text-[#111111]">
            Por qué nos llamamos Chads
          </h2>
          <div className="mt-4 space-y-4 text-[15.5px] leading-[1.75] text-slate-600">
            <p>
              A mediados del siglo XX, las primeras computadoras se programaban con tarjetas de
              cartón perforado. Cada pequeño rectángulo que la máquina cortaba se llamaba{" "}
              <strong className="text-[#111111]">chad</strong>. Bastaba una sola letra incorrecta o
              una perforación incompleta para tener que desechar toda la tarjeta y empezar desde
              cero.
            </p>
            <p>
              Durante décadas, las tarjetas de presentación en papel repitieron el mismo problema:
              cambia un teléfono, un puesto o un vendedor, y cientos de tarjetas terminan en la
              basura sin dejar rastro de quién recibió tus datos ni qué venta generaron.
            </p>
            <p>
              En <strong className="text-[#111111]">chads.mx</strong> conservamos la elegancia de
              un objeto físico preciso —representado en el trazo naranja rectangular de nuestro logotipo— y lo
              combinamos con tecnología NFC sin contacto y herramientas comerciales en la nube.
              Actualizas tu perfil en dos clics, reasignas tarjetas cuando tu equipo crece y mides
              cada interacción en tiempo real.
            </p>
          </div>
        </section>

        {/* Pillars */}
        <section className="mt-12 grid gap-6 md:grid-cols-3">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article
                key={pillar.title}
                className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.07)]"
              >
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-5 text-[18px] font-black tracking-[-0.015em] text-[#111111]">
                  {pillar.title}
                </h2>
                <p className="mt-2.5 text-[14.5px] leading-[1.65] text-slate-600">
                  {pillar.description}
                </p>
              </article>
            );
          })}
        </section>

        {/* Solutions Summary */}
        <section className="mt-12 rounded-3xl border border-slate-200/90 bg-white p-8 sm:p-10">
          <h2 className="text-[24px] font-black tracking-[-0.02em] text-[#111111]">
            Un ecosistema que escala contigo
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {[
              {
                name: "Chad Free (Gratis · Sin costo)",
                detail:
                  "Perfil digital listo en minutos con vCard descargable, enlaces ilimitados, banner personalizable y código QR en id.chads.mx.",
              },
              {
                name: "Chad Solo ($99 MXN/mes)",
                detail:
                  "Tarjeta física ($499 pago único con 1er mes incluido) sin reimprimir jamás + CRM basado en tus registros y captura con IA (50 escaneos/mes).",
              },
              {
                name: "Chad Teams ($890 MXN/mes)",
                detail:
                  "Preparamos tu operación con diseño para Expos, Restaurantes, Ventas en mostrador o eventos de networking, con reasignación en 1 clic y CRM compartido.",
              },
              {
                name: "Chads Enterprise (A la medida)",
                detail:
                  "Implementaciones multi-sucursal y atribución entre tiendas físicas y e-commerce (Shopify / Tiendanube) con tarjetas, tótems de mostrador y comisiones por vendedor.",
              },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-5"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#FF5500]" />
                <div>
                  <h3 className="text-[15.5px] font-black text-[#111111]">{item.name}</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-slate-600">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 pt-6">
            <div className="flex items-center gap-2 text-[14px] text-slate-600">
              <MapPin className="h-4 w-4 text-[#FF5500]" />
              <span>Monterrey, Nuevo León, México · Envíos a toda la República Mexicana</span>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/contact"
                className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13.5px] font-bold text-[#111111] transition-colors hover:border-[#111111]"
              >
                Hablar con el equipo
              </Link>
              <Link
                href="/#precios"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,85,0,0.6)] transition-all hover:bg-[#C2410C]"
              >
                <span>Ver planes y precios</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-[13px] text-slate-600 sm:px-8">
          <div className="flex items-center gap-2.5">
            <ChadsLogo variant="lockup" size="xs" />
            <span className="text-slate-300">•</span>
            <span>Simple, sencillo, sin complicaciones.</span>
          </div>
          <nav aria-label="Enlaces legales e institucionales" className="flex flex-wrap items-center gap-5">
            <Link href="/blog" className="hover:text-[#111111]">Blog</Link>
            <Link href="/about" className="font-bold text-[#111111]">Nosotros</Link>
            <Link href="/contact" className="hover:text-[#111111]">Contacto</Link>
            <Link href="/privacy" className="hover:text-[#111111]">Privacidad</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
