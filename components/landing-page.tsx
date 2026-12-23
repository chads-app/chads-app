"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wifi,
  Zap,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import { ChadStoryVideo } from "@/components/chad-story-video";
import { HeroChadCards } from "@/components/hero-chad-cards";
import { PricingSection } from "@/components/pricing-section";

const HOW_IT_WORKS_STEPS = [
  {
    number: "01",
    title: "Asigna tarjetas",
    description:
      "Entrega tarjetas físicas o virtuales a tu equipo en 1 clic.",
    icon: CreditCard,
  },
  {
    number: "02",
    title: "Define límites",
    description: "Controla presupuestos y categorías al instante.",
    icon: SlidersHorizontal,
  },
  {
    number: "03",
    title: "Todo automatizado",
    description:
      "Olvídate de comprobar facturas; visualiza todo en tiempo real.",
    icon: Zap,
  },
];

const BENEFITS = [
  {
    title: "Visibilidad en tiempo real",
    description:
      "Cada movimiento se registra al segundo, clasificado por persona, proyecto y categoría sin esperar al cierre de mes.",
    icon: Wifi,
  },
  {
    title: "0% fricción para tu equipo",
    description:
      "Sin reembolsos manuales ni hojas de cálculo infinitas. Tu equipo paga, la plataforma concilia.",
    icon: Sparkles,
  },
  {
    title: "Seguridad con control granular",
    description:
      "Congela tarjetas, ajusta topes o cambia reglas de gasto en dos clics desde cualquier dispositivo.",
    icon: ShieldCheck,
  },
];

export function LandingPage() {
  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      {/* NAVIGATION BAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          {/* Far Left Official Chads Logo */}
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>

          {/* Center Nav Links */}
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-7 text-[14px] md:flex"
          >
            <a
              href="#que-es"
              className="font-bold text-[#111111] transition-colors hover:text-[#FF5500]"
            >
              ¿Qué es un Chad?
            </a>
            <a
              href="#historia"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Historia
            </a>
            <a
              href="#como-funciona"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Cómo funciona
            </a>
            <a
              href="#beneficios"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Beneficios
            </a>
            <a
              href="#precios"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Precios
            </a>
            <Link
              href="/blog"
              className="font-normal text-slate-600 transition-colors hover:text-[#FF5500]"
            >
              Blog
            </Link>
          </nav>

          {/* Far Right Action Buttons */}
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-bold text-[#111111] transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              Iniciar sesión
            </Link>
            <a
              href="#precios"
              className="rounded-lg bg-[#FF5500] px-4 py-2 text-[13px] font-bold text-white shadow-[0_6px_20px_-6px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C] hover:shadow-[0_8px_24px_-6px_rgba(255,85,0,0.75)]"
            >
              Solicitar Tarjeta
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* HERO SECTION (SPLIT LAYOUT) */}
        <section
          id="que-es"
          className="scroll-mt-20 pb-10 pt-12 sm:pt-16 lg:pb-14 lg:pt-20"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-8">
            {/* Left Column */}
            <div className="lg:col-span-6">
              <h1 className="font-lato text-[38px] font-black leading-[1.03] tracking-[-0.03em] text-[#111111] sm:text-[48px] lg:text-[52px]">
                <span className="block">UNA TARJETA INICIÓ </span>
                <span className="block">LA ERA DIGITAL. </span>
                <span className="block text-[#FF5500]">
                  ESTA LA SIMPLIFICA.
                </span>
              </h1>

              <p className="mt-6 max-w-[490px] text-[17px] font-normal leading-[1.6] text-slate-700 sm:text-[18px]">
                Un <em className="font-bold not-italic text-[#111111]">chad</em>{" "}
                era el diminuto recorte que encendía las primeras computadoras.
                Hoy, <strong className="font-bold text-[#111111]">Chads</strong>{" "}
                convierte una sola tarjeta NFC en tu perfil digital, tu CRM y
                tus ventas — sin volver a reimprimir jamás.
              </p>

              {/* CTA Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="#precios"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-6 py-3.5 text-[14px] font-bold text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#C2410C]"
                >
                  <span>Elegir mi plan</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#historia"
                  className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-[14px] font-bold text-[#111111] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-400 hover:bg-slate-50"
                >
                  Ver la historia
                </a>
              </div>

              {/* Brand Signature Microcopy */}
              <p className="mt-4 text-[13.5px] font-bold text-slate-600">
                Chads: simple, sencillo, sin complicaciones.
              </p>
            </div>

            {/* Right Column: Iconic Punched Card + Matte Black CHADS Card */}
            <div className="lg:col-span-6">
              <HeroChadCards />
            </div>
          </div>
        </section>

        {/* STORYTELLING SECTION (VIDEO & SALES PITCH) */}
        <section id="historia" className="scroll-mt-24 py-6 sm:py-12">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            {/* EDITORIAL STORYTELLING + LOOPING VIDEO + HIGH-CONVERSION CTA */}
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_16px_48px_-20px_rgba(15,23,42,0.1)] sm:p-9">
              <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                {/* Left: Lightweight Looping Video + 1-Line Lore */}
                <div className="space-y-3 lg:col-span-6">
                  <ChadStoryVideo />

                  <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                    <ChadsLogo
                      variant="mark"
                      size="xs"
                      tone="badge"
                      className="h-5 w-5 shrink-0"
                    />
                    <p className="text-[12.5px] leading-snug text-[#334155]">
                      <strong className="font-bold text-[#111111]">
                        Nuestro trazo naranja
                      </strong>{" "}
                      nace del chad rectangular que activaba las tarjetas
                      originales.
                    </p>
                  </div>
                </div>

                {/* Right: Punchy 3-Line Story + High-Contrast CTA */}
                <div className="space-y-5 lg:col-span-6">
                  <div>
                    <p className="text-[11.5px] font-black uppercase tracking-[0.16em] text-[#FF5500]">
                      Del papel al NFC
                    </p>
                    <h2 className="mt-2 text-[26px] font-black leading-[1.1] tracking-[-0.03em] text-[#111111] sm:text-[32px]">
                      Un <span className="text-[#FF5500]">chad</span> roto
                      detenía la máquina. Un contacto perdido detiene tus
                      ventas.
                    </h2>
                  </div>

                  <ul className="space-y-2.5 text-[14.5px] text-slate-600">
                    <li className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[11px] font-black text-[#111111]">
                        1
                      </span>
                      <span>
                        <strong className="font-bold text-[#111111]">
                          Ayer:
                        </strong>{" "}
                        un error en cartón obligaba a tirar y reimprimir todo.
                      </span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[11px] font-black text-[#111111]">
                        2
                      </span>
                      <span>
                        <strong className="font-bold text-[#111111]">
                          Hoy:
                        </strong>{" "}
                        el papel perdido y los datos sin CRM frenan tus cierres.
                      </span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF5500] font-mono text-[11px] font-black text-white">
                        3
                      </span>
                      <span>
                        <strong className="font-bold text-[#111111]">
                          Con Chads:
                        </strong>{" "}
                        un toque NFC captura leads y actualiza todo al instante.
                      </span>
                    </li>
                  </ul>

                  {/* High-Contrast Action CTA Card */}
                  <div className="relative overflow-hidden rounded-2xl bg-[#111111] p-5 text-white shadow-[0_18px_40px_-14px_rgba(17,17,17,0.45)]">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#FF5500]/25 blur-2xl"
                    />
                    <div className="relative space-y-3.5">
                      <p className="text-[15px] font-black tracking-[-0.01em] text-white">
                        Cero papel. Cero reimpresiones.{" "}
                        <span className="text-[#FF5500]">Más cierres.</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href="#precios"
                          className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-6 py-3 text-[14px] font-black text-white shadow-[0_12px_28px_-6px_rgba(255,85,0,0.7)] transition-all hover:-translate-y-0.5 hover:bg-[#FF6A1A]"
                        >
                          <span>Quiero mi tarjeta CHADS</span>
                          <ArrowRight className="h-4 w-4" />
                        </a>
                        <Link
                          href="/register?plan=free"
                          className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-[13px] font-bold text-white transition-colors hover:bg-white/15"
                        >
                          Empezar gratis ($0)
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS / VALUE PROP SECTION */}
        <section
          id="como-funciona"
          className="scroll-mt-24 py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-[12px] font-black uppercase tracking-[0.16em] text-[#FF5500]">
                Cómo funciona
              </p>
              <h2 className="mt-3 text-[34px] font-black tracking-[-0.03em] text-[#111111] sm:text-[42px]">
                Control total en 2 clics
              </h2>
              <p className="mt-3 text-[16px] font-normal leading-relaxed text-slate-600">
                Diseñado con precisión quirúrgica para que administrar los
                gastos de tu empresa tome segundos, no días.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.number}
                    className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-8 shadow-[0_8px_28px_-12px_rgba(15,23,42,0.07)] transition-all hover:-translate-y-0.5 hover:border-slate-300"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-[#F8FAFC] text-[#111111] transition-colors group-hover:border-[#FF5500]/30 group-hover:bg-[#FFF5F0] group-hover:text-[#FF5500]">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="font-mono text-[13px] font-bold tracking-wider text-slate-300">
                          {step.number}
                        </span>
                      </div>

                      <h3 className="mt-6 text-[20px] font-black tracking-[-0.02em] text-[#111111]">
                        {step.title}
                      </h3>
                      <p className="mt-2.5 text-[15px] font-normal leading-[1.6] text-slate-600">
                        {step.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* BENEFITS SECTION */}
        <section id="beneficios" className="scroll-mt-24 pb-16 pt-2">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-6 md:grid-cols-3">
              {BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_6px_22px_-12px_rgba(15,23,42,0.06)]"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#111111] text-white">
                      <Icon className="h-4 w-4 text-[#FF5500]" />
                    </div>
                    <h3 className="mt-4 text-[17px] font-bold text-[#111111]">
                      {benefit.title}
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
                      {benefit.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* PRICING SECTION — AQUÍ EMPIEZA LA COMPRA */}
        <section
          id="precios"
          className="scroll-mt-24 border-t border-slate-200/70 pb-20 pt-16 sm:pt-24"
        >
          <div className="space-y-10">
            <PricingSection />

            {/* Minimalist Editorial Dark Conversion Band */}
            <div className="mx-auto max-w-6xl px-5 sm:px-8">
              <div className="relative overflow-hidden rounded-3xl bg-[#111111] px-8 py-12 text-white shadow-[0_24px_60px_-20px_rgba(17,17,17,0.45)] sm:px-12 sm:py-14">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#FF5500]/20 blur-3xl"
              />
              <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12px] font-bold text-[#FF5500]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Activación inmediata</span>
                  </div>
                  <h2 className="mt-4 text-[28px] font-black tracking-[-0.025em] text-white sm:text-[36px]">
                    Toma el control de tu negocio hoy en dos clics.
                  </h2>
                  <p className="mt-2.5 text-[15px] font-normal text-slate-300">
                    Empieza gratis o configura tus tarjetas, llaveros y Mini
                    Tótem CHADS con personalización opcional.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/store?plan=solo"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-6 py-3.5 text-[14px] font-bold text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C]"
                  >
                    <span>Configurar mi pedido</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/register?plan=free"
                    className="inline-flex items-center rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-[14px] font-bold text-white transition-colors hover:bg-white/10"
                  >
                    Crear cuenta gratis
                  </Link>
                </div>
              </div>
            </div>
            </div>
          </div>
        </section>
      </main>

      {/* BOTTOM BANNER / TRUST BAR */}
      <footer className="border-t border-slate-200/80 bg-white/90 py-6 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-center sm:flex-row sm:px-8 sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <ChadsLogo variant="lockup" size="xs" />
            <p className="text-[13px] font-normal tracking-wide text-slate-600">
              <span className="mx-1.5 text-slate-300">•</span>
              <span>Control total con 2 clics</span>
              <span className="mx-2 text-slate-300">•</span>
              <span>Diseñado para ser ridículamente simple</span>
            </p>
          </div>
          <nav
            aria-label="Enlaces institucionales y legales"
            className="flex flex-wrap items-center justify-center gap-5 text-[13px] font-medium text-slate-600"
          >
            <Link href="/blog" className="transition-colors hover:text-[#111111]">
              Blog
            </Link>
            <Link href="/about" className="transition-colors hover:text-[#111111]">
              Nosotros
            </Link>
            <Link href="/contact" className="transition-colors hover:text-[#111111]">
              Contacto
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-[#111111]">
              Privacidad
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
