import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Clock, Mail, MapPin, MessageSquare, Receipt } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";

export const metadata: Metadata = {
  title: "Contacto y soporte comercial — chads.mx",
  description:
    "Ponte en contacto con el equipo de chads.mx para ventas corporativas B2B, proyectos Chads Enterprise a la medida, personalización de tarjetas y soporte técnico en México.",
  alternates: {
    canonical: "https://chads.mx/contact",
  },
  openGraph: {
    title: "Contacto | chads.mx",
    description:
      "Atención directa para pedidos por volumen Chad Teams, implementaciones Chads Enterprise y facturación CFDI 4.0 en México.",
    url: "https://chads.mx/contact",
    type: "website",
    siteName: "chads.mx",
    locale: "es_MX",
  },
};

const CHANNELS = [
  {
    icon: Mail,
    title: "Atención general y soporte",
    value: "hola@chads.mx",
    href: "mailto:hola@chads.mx",
    description:
      "Dudas sobre tu cuenta, activación de tarjetas o llaveros NFC, configuración de perfiles y seguimiento de pedidos.",
  },
  {
    icon: Building2,
    title: "Ventas B2B y personalización",
    value: "ventas@chads.mx",
    href: "mailto:ventas@chads.mx",
    description:
      "Cotizaciones de Chad Teams para expos, restaurantes o mostrador, personalización corporativa e implementaciones Chads Enterprise a la medida.",
  },
  {
    icon: Receipt,
    title: "Privacidad y datos personales",
    value: "privacidad@chads.mx",
    href: "mailto:privacidad@chads.mx",
    description:
      "Solicitudes de derechos ARCO, cumplimiento de privacidad LFPDPPP y consultas de seguridad corporativa.",
  },
];

export default function ContactPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contacto — chads.mx",
    url: "https://chads.mx/contact",
    mainEntity: {
      "@type": "Organization",
      name: "chads.mx",
      url: "https://chads.mx",
      email: "hola@chads.mx",
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: "hola@chads.mx",
          areaServed: "MX",
          availableLanguage: ["es", "en"],
        },
        {
          "@type": "ContactPoint",
          contactType: "sales",
          email: "ventas@chads.mx",
          areaServed: "MX",
          availableLanguage: ["es", "en"],
        },
      ],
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
            <Link href="/about" className="text-slate-600 transition-colors hover:text-[#111111]">
              Nosotros
            </Link>
            <Link href="/contact" className="font-bold text-[#FF5500]">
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
            Contacto directo
          </p>
          <h1 className="mt-3 text-[36px] font-black leading-[1.08] tracking-[-0.03em] text-[#111111] sm:text-[48px]">
            Hablemos de tu equipo, tus tarjetas o tu proyecto retail.
          </h1>
          <p className="mt-5 text-[17px] leading-[1.7] text-slate-600">
            Respondemos rápido y sin rodeos. Ya sea que quieras personalizar un lote de tarjetas NFC
            para tu fuerza comercial, implementar Mini Tótems en tus sucursales o resolver una duda
            de tu pedido, nuestro equipo en Monterrey está listo para ayudarte.
          </p>
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-3">
          {CHANNELS.map((channel) => {
            const Icon = channel.icon;
            return (
              <article
                key={channel.title}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-7 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.07)]"
              >
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-5 text-[18px] font-black text-[#111111]">{channel.title}</h2>
                  <p className="mt-2 text-[14.5px] leading-[1.65] text-slate-600">
                    {channel.description}
                  </p>
                </div>
                <a
                  href={channel.href}
                  className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-black text-[#FF5500] hover:underline"
                >
                  <span>{channel.value}</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              </article>
            );
          })}
        </section>

        <section className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-slate-200/90 bg-white p-8">
            <h2 className="text-[21px] font-black text-[#111111]">
              Información operativa en México
            </h2>
            <ul className="mt-5 space-y-4 text-[14.5px] text-slate-600">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#FF5500]" />
                <div>
                  <strong className="block text-[#111111]">Sede operativa</strong>
                  Monterrey, Nuevo León, México. Realizamos envíos nacionales rastreables a las 32
                  entidades federativas.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#FF5500]" />
                <div>
                  <strong className="block text-[#111111]">Horario de atención</strong>
                  Lunes a viernes de 9:00 a 18:00 horas (Tiempo del Centro de México, CST).
                </div>
              </li>
              <li className="flex items-start gap-3">
                <MessageSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#FF5500]" />
                <div>
                  <strong className="block text-[#111111]">Facturación fiscal</strong>
                  Emitimos factura electrónica CFDI 4.0 en todos los pedidos de hardware NFC y
                  suscripciones comerciales.
                </div>
              </li>
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-3xl bg-[#111111] p-8 text-white">
            <div>
              <p className="text-[12px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
                Autoservicio inmediato
              </p>
              <h2 className="mt-3 text-[24px] font-black leading-tight text-white">
                ¿Prefieres configurar tu pedido o probar gratis ahora mismo?
              </h2>
              <p className="mt-3 text-[14.5px] leading-relaxed text-slate-300">
                Puedes crear tu tarjeta digital gratis en menos de dos minutos o elegir directamente
                tu plan Solo, Teams u Omni con hardware NFC y personalización opcional.
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/store?plan=teams"
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-5 py-3 text-[14px] font-bold text-white transition-colors hover:bg-[#C2410C]"
              >
                <span>Configurar pedido</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register?plan=free"
                className="inline-flex items-center rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-[14px] font-bold text-white transition-colors hover:bg-white/10"
              >
                Empezar con Chad Free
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
            <Link href="/about" className="hover:text-[#111111]">Nosotros</Link>
            <Link href="/contact" className="font-bold text-[#111111]">Contacto</Link>
            <Link href="/privacy" className="hover:text-[#111111]">Privacidad</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
