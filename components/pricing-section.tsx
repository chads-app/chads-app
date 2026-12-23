"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, MessageSquare, ShieldCheck } from "lucide-react";
import {
  PLAN_CONFIG,
  PLAN_TIERS,
  type PlanTier,
} from "@/lib/plans/entitlements";

type BillingCycle = "monthly" | "annual";

const PLAN_CARD_META: Record<
  PlanTier,
  {
    badge: string;
    badgeTone: "free" | "popular" | "soft";
    highlighted?: boolean;
    hardwareNote: string;
    highlights: string[];
    ctaLabel: string;
    buildHref: (billing: BillingCycle) => string;
    showAdvisorLink?: boolean;
  }
> = {
  free: {
    badge: "GRATIS",
    badgeTone: "free",
    hardwareNote: "Sin costo · Para siempre",
    highlights: [
      "Tu enlace personal (id.chads.mx/u/tu-nombre) y código QR",
      "Botones directos a WhatsApp, teléfono, correo y redes",
      "Tus clientes guardan tu contacto en su celular en 1 toque",
      "Portada, foto, color y tema totalmente personalizables",
    ],
    ctaLabel: "Crear cuenta gratis",
    buildHref: () => "/register?plan=free",
  },
  solo: {
    badge: "Más popular",
    badgeTone: "popular",
    highlighted: true,
    hardwareNote: "Tarjeta física $499 (pago único · incluye 1er mes)",
    highlights: [
      "CRM basado en tus registros en Chads para dar seguimiento a cada prospecto",
      "Sin reimprimir tarjetas físicas jamás — actualiza tus datos al instante",
      "Captura con IA (50 escaneos/mes) tomando foto a tarjetas de presentación o datos de tus contactos",
      "Si pausas tu suscripción, tu tarjeta física sigue funcionando con tu perfil básico",
    ],
    ctaLabel: "Configurar y comprar",
    buildHref: (billing) =>
      billing === "annual"
        ? "/store?plan=solo&billing=annual"
        : "/store?plan=solo",
  },
  teams: {
    badge: "Equipos B2B",
    badgeTone: "soft",
    hardwareNote: "Desde 10 tarjetas (pago único · incluye 1er mes)",
    highlights: [
      "Preparamos tu operación con diseño para Expos, Restaurantes, Ventas en mostrador o eventos de networking",
      "Sin reimprimir tarjetas físicas jamás: reasigna en 1 clic si cambia un vendedor",
      "CRM compartido con captura con IA y seguimiento de todo tu equipo",
      "Personalización opcional con el logo y nombres de tu equipo",
    ],
    ctaLabel: "Configurar equipo",
    buildHref: (billing) =>
      billing === "annual"
        ? "/store?plan=teams&billing=annual"
        : "/store?plan=teams",
    showAdvisorLink: true,
  },
  omni: {
    badge: "A la medida",
    badgeTone: "soft",
    hardwareNote: "Proyectos +50 tarjetas o tiendas con e-commerce",
    highlights: [
      "Operación multi-sucursal con tarjetas, tótems de mostrador y llaveros personalizados",
      "Conexión con Shopify o Tiendanube para medir qué vendedor y sucursal genera cada venta online",
      "Cálculo automático de comisiones y seguimiento por WhatsApp",
      "Acompañamiento dedicado e implementación llave en mano",
    ],
    ctaLabel: "Cotizar con asesor",
    buildHref: () => "/contact",
    showAdvisorLink: false,
  },
};

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function PricingSection({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const [billing, setBilling] = useState<BillingCycle>("monthly");

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 sm:px-8">
      {/* Heading + Monthly/Annual Toggle */}
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-[12px] font-black uppercase tracking-[0.16em] text-[#FF5500]">
          Planes y precios
        </p>
        {standalone ? (
          <h1 className="mt-2.5 text-[34px] font-black tracking-[-0.03em] text-[#111111] sm:text-[44px]">
            Elige tu plan y configura tu pedido
          </h1>
        ) : (
          <h2 className="mt-2.5 text-[34px] font-black tracking-[-0.03em] text-[#111111] sm:text-[42px]">
            Elige tu plan y configura tu pedido
          </h2>
        )}
        <p className="mt-2.5 text-[15.5px] font-normal leading-relaxed text-slate-600">
          Empieza sin costo o activa tu CRM con captura por IA y tarjetas
          físicas sin volver a reimprimir jamás.
        </p>

        {/* Billing Toggle */}
        <div className="mt-6 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            className={`rounded-full px-4 py-1.5 text-[13px] font-bold transition-all ${
              billing === "monthly"
                ? "bg-[#111111] text-white shadow-xs"
                : "text-slate-600 hover:text-[#111111]"
            }`}
          >
            Mensual
          </button>
          <button
            type="button"
            onClick={() => setBilling("annual")}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[13px] font-bold transition-all ${
              billing === "annual"
                ? "bg-[#FF5500] text-white shadow-xs"
                : "text-slate-700 hover:text-[#111111]"
            }`}
          >
            <span>Anual</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-black uppercase tracking-wide ${
                billing === "annual"
                  ? "bg-white/20 text-white"
                  : "bg-[#FFF5F0] text-[#FF5500]"
              }`}
            >
              2 meses gratis
            </span>
          </button>
        </div>
      </div>

      {/* 4 Plan Cards */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {PLAN_TIERS.map((tier) => {
          const plan = PLAN_CONFIG[tier];
          const meta = PLAN_CARD_META[tier];
          const isFree = tier === "free";
          const isEnterprise = tier === "omni";
          const isAnnual = billing === "annual" && !isFree && !isEnterprise;

          const mainPrice = isFree
            ? "$0"
            : isEnterprise
              ? "A la medida"
              : isAnnual
                ? formatMxn(plan.annualPriceMxn)
                : formatMxn(plan.monthlyPriceMxn);

          const priceUnit = isFree
            ? "MXN"
            : isEnterprise
              ? ""
              : isAnnual
                ? "MXN / año"
                : "MXN / mes";

          return (
            <article
              key={tier}
              className={`relative flex flex-col justify-between rounded-2xl border bg-white p-6 transition-all ${
                meta.highlighted
                  ? "border-[#FF5500] shadow-[0_18px_42px_-16px_rgba(255,85,0,0.28)] ring-1 ring-[#FF5500]/20"
                  : isFree
                    ? "border-emerald-200/90 shadow-[0_8px_28px_-14px_rgba(16,185,129,0.14)] hover:border-emerald-300"
                    : isEnterprise
                      ? "border-slate-300/90 bg-slate-50/40 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.1)] hover:border-[#111111]"
                      : "border-slate-200/90 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.08)] hover:border-slate-300"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-black uppercase tracking-[0.08em] text-[#111111]">
                    {plan.name}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-black tracking-wide ${
                      meta.badgeTone === "free"
                        ? "bg-emerald-600 text-white"
                        : meta.badgeTone === "popular"
                          ? "bg-[#FF5500] text-white"
                          : isEnterprise
                            ? "bg-[#111111] text-white"
                            : "bg-[#FFF5F0] text-[#FF5500]"
                    }`}
                  >
                    {meta.badge}
                  </span>
                </div>

                <p className="mt-2 text-[12.5px] font-normal text-slate-500">
                  {plan.audience}
                </p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span
                    className={`font-black tracking-[-0.03em] text-[#111111] ${
                      isEnterprise ? "text-[26px]" : "text-[32px]"
                    }`}
                  >
                    {mainPrice}
                  </span>
                  {priceUnit ? (
                    <span className="text-[12px] font-bold text-slate-500">
                      {priceUnit}
                    </span>
                  ) : null}
                </div>

                {isAnnual ? (
                  <p className="mt-1 text-[11.5px] font-bold text-emerald-700">
                    Ahorras {formatMxn(plan.annualSavingsMxn)} · 2 meses gratis
                  </p>
                ) : null}

                <p
                  className={`mt-1.5 text-[12px] font-bold leading-snug ${
                    isFree
                      ? "text-emerald-700"
                      : isEnterprise
                        ? "text-slate-700"
                        : "text-[#FF5500]"
                  }`}
                >
                  {meta.hardwareNote}
                </p>

                <p className="mt-4 border-t border-slate-100 pt-4 text-[13px] leading-relaxed text-slate-600">
                  {plan.tagline}
                </p>

                <ul className="mt-4 space-y-2.5 text-[12.5px] text-slate-700">
                  {meta.highlights.map((item, idx) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isFree ? "text-emerald-600" : "text-[#FF5500]"
                        }`}
                      />
                      <span
                        className={
                          tier === "teams" && idx === 0
                            ? "font-bold text-[#111111]"
                            : undefined
                        }
                      >
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 space-y-2">
                <Link
                  href={meta.buildHref(billing)}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-[13.5px] font-bold transition-all ${
                    meta.highlighted
                      ? "bg-[#FF5500] text-white shadow-[0_10px_24px_-8px_rgba(255,85,0,0.6)] hover:bg-[#C2410C]"
                      : isFree
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-slate-200 bg-[#F8FAFC] text-[#111111] hover:border-[#111111] hover:bg-[#111111] hover:text-white"
                  }`}
                >
                  <span>{meta.ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                {meta.showAdvisorLink ? (
                  <Link
                    href="/contact"
                    className="inline-flex w-full items-center justify-center gap-1.5 py-1 text-[11.5px] font-bold text-slate-500 transition-colors hover:text-[#111111]"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#FF5500]" />
                    <span>¿Prefieres cotizar con un asesor?</span>
                  </Link>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {/* Hardware Protection Guarantee Note */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-5 py-4 text-[13px] text-slate-600 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3 sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF5F0] text-[#FF5500]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <p className="leading-snug">
            <strong className="font-bold text-[#111111]">
              Tu tarjeta nunca deja de funcionar:
            </strong>{" "}
            si en algún momento pausas tu mensualidad, tu tarjeta física sigue
            abriendo tu perfil digital básico sin costo; solo pausas el CRM y la
            captura con IA.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
          Sin plazos forzosos
        </span>
      </div>
    </div>
  );
}
