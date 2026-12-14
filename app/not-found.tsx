import Link from "next/link";
import { ArrowRight, BookOpen, Home, Mail, ShoppingBag } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";

export default function NotFound() {
  return (
    <div className="bg-blueprint-grid flex min-h-screen flex-col font-lato text-[#111111]">
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>
          <Link
            href="/store?plan=solo"
            className="inline-flex items-center rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13.5px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,85,0,0.6)] transition-all hover:bg-[#E64D00]"
          >
            Solicitar Tarjeta
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-8">
        <span className="inline-flex items-center rounded-full border border-[#FF5500]/25 bg-[#FFF5F0] px-3.5 py-1 text-[12px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
          Error 404 · Página no encontrada
        </span>
        <h1 className="mt-5 text-[34px] font-black leading-[1.1] tracking-[-0.03em] text-[#111111] sm:text-[46px]">
          Esta ruta no existe en chads.mx
        </h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-slate-600">
          La dirección que buscas pudo haberse movido o no estar disponible. Aquí tienes los accesos
          principales para continuar sin complicaciones:
        </p>

        <div className="mt-8 grid w-full gap-3.5 text-left sm:grid-cols-2">
          <Link
            href="/"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#FF5500]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                <Home className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[15px] font-black text-[#111111]">Inicio y planes</p>
                <p className="text-[13px] text-slate-500">Chad Free, Solo, Teams y Omni</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF5500]" />
          </Link>

          <Link
            href="/blog"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#FF5500]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[15px] font-black text-[#111111]">Blog de chads.mx</p>
                <p className="text-[13px] text-slate-500">Guías NFC, ROI y ventas B2B</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF5500]" />
          </Link>

          <Link
            href="/store?plan=solo"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#FF5500]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[15px] font-black text-[#111111]">Configurar pedido NFC</p>
                <p className="text-[13px] text-slate-500">Tarjetas, llaveros y Mini Tótem</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF5500]" />
          </Link>

          <Link
            href="/contact"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#FF5500]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[15px] font-black text-[#111111]">Contacto y soporte</p>
                <p className="text-[13px] text-slate-500">hola@chads.mx · Monterrey, NL</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#FF5500]" />
          </Link>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 py-5 text-center text-[13px] text-slate-600">
        <span>Chads: simple, sencillo, sin complicaciones · </span>
        <Link href="/about" className="font-bold text-[#111111] hover:text-[#FF5500]">
          Nosotros
        </Link>
        <span> · </span>
        <Link href="/privacy" className="font-bold text-[#111111] hover:text-[#FF5500]">
          Privacidad
        </Link>
      </footer>
    </div>
  );
}
