import type { Metadata } from "next";
import Link from "next/link";
import { ChadsLogo } from "@/components/chads-logo";
import { PricingSection } from "@/components/pricing-section";

export const metadata: Metadata = {
  title: "Planes y Precios — chads.mx",
  description:
    "Empieza gratis o activa Chad Solo ($99 MXN/mes), Chad Teams ($890 MXN/mes) o Chads Enterprise a la medida, con opción anual de 2 meses gratis.",
  alternates: {
    canonical: "https://chads.mx/precios",
  },
};

export default function PreciosPage() {
  return (
    <div className="bg-blueprint-grid flex min-h-screen flex-col font-lato text-[#111111]">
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
              ¿Qué es un Chad?
            </Link>
            <Link
              href="/#como-funciona"
              className="font-normal text-slate-600 transition-colors hover:text-[#111111]"
            >
              Cómo funciona
            </Link>
            <Link
              href="/precios"
              className="font-bold text-[#FF5500]"
            >
              Precios
            </Link>
            <Link
              href="/blog"
              className="font-normal text-slate-600 transition-colors hover:text-[#FF5500]"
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
              href="/store?plan=solo"
              className="rounded-lg bg-[#FF5500] px-4 py-2 text-[13px] font-bold text-white shadow-[0_6px_20px_-6px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C]"
            >
              Solicitar Tarjeta
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 py-12 sm:py-16">
        <PricingSection standalone />
      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 py-6 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-center sm:flex-row sm:px-8 sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <ChadsLogo variant="lockup" size="xs" />
            <p className="text-[13px] font-normal tracking-wide text-slate-600">
              <span className="mx-1.5 text-slate-300">•</span>
              <span>Control total con 2 clics</span>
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
            <Link href="/terms" className="transition-colors hover:text-[#111111]">
              Términos
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
