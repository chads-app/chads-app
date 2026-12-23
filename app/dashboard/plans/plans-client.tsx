"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ShoppingBag, Sparkles } from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import {
  PLAN_CONFIG,
  PLAN_TIERS,
  type PlanTier,
} from "@/lib/plans/entitlements";

export function PlansClient({
  org,
  userEmail,
  mode,
}: {
  org: { id: string; name: string; slug: string; planTier: PlanTier };
  userEmail: string | null;
  mode: "live" | "demo";
}) {
  const router = useRouter();
  const [currentTier, setCurrentTier] = useState<PlanTier>(org.planTier);
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const [updatingTier, setUpdatingTier] = useState<PlanTier | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSwitchPlan(tier: PlanTier) {
    if (tier === currentTier) return;
    setError(null);
    setFeedback(null);

    if (mode === "demo") {
      setCurrentTier(tier);
      setFeedback(`Plan cambiado a ${PLAN_CONFIG[tier].name} (modo demo).`);
      return;
    }

    setUpdatingTier(tier);
    try {
      const res = await fetch("/api/org/plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ org_id: org.id, plan_tier: tier }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        default_route?: string;
      };

      if (!res.ok) {
        setError(payload.error ?? "No se pudo cambiar el plan.");
        return;
      }

      setCurrentTier(tier);
      setFeedback(`Plan actualizado a ${PLAN_CONFIG[tier].name}.`);
      router.refresh();
    } catch {
      setError("Error de red al actualizar el plan.");
    } finally {
      setUpdatingTier(null);
    }
  }

  return (
    <PolarisShell
      activeNav="plans"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={currentTier}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Planes y Licencias"
      headerMeta={PLAN_CONFIG[currentTier].name}
      headerStatus="Plan activo"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
              Escala cuando lo necesites
            </p>
            <h1 className="mt-1 text-[28px] font-black tracking-[-0.03em] text-[#111111]">
              Planes y Licencias Chads
            </h1>
            <p className="mt-1 text-[14px] text-slate-600">
              Simple, sencillo, sin complicaciones: activa tu plan o agrega
              tarjetas, llaveros y Mini Tótem NFC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 text-[12px] font-bold">
              <button
                type="button"
                onClick={() => setBilling("monthly")}
                className={`rounded-full px-3 py-1 transition-all ${
                  billing === "monthly"
                    ? "bg-[#111111] text-white"
                    : "text-slate-600 hover:text-[#111111]"
                }`}
              >
                Mensual
              </button>
              <button
                type="button"
                onClick={() => setBilling("annual")}
                className={`rounded-full px-3 py-1 transition-all ${
                  billing === "annual"
                    ? "bg-[#FF5500] text-white"
                    : "text-slate-600 hover:text-[#111111]"
                }`}
              >
                Anual · 2 meses gratis
              </button>
            </div>

            <Link
              href={`/store?plan=${currentTier === "free" ? "solo" : currentTier}${
                billing === "annual" ? "&billing=annual" : ""
              }`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-black"
            >
              <ShoppingBag className="h-4 w-4 text-[#FF5500]" />
              <span>Pedir tarjetas</span>
            </Link>
          </div>
        </div>

        {feedback ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-bold text-emerald-800">
            {feedback}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-bold text-red-700">
            {error}
          </div>
        ) : null}

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PLAN_TIERS.map((tier) => {
            const def = PLAN_CONFIG[tier];
            const isCurrent = currentTier === tier;
            const isBusy = updatingTier === tier;
            const isFree = tier === "free";
            const isEnterprise = tier === "omni";
            const isAnnual = billing === "annual" && !isFree && !isEnterprise;
            const displayPrice = isFree
              ? "$0"
              : isEnterprise
                ? "A la medida"
                : isAnnual
                  ? `$${def.annualPriceMxn.toLocaleString("es-MX")}`
                  : `$${def.monthlyPriceMxn.toLocaleString("es-MX")}`;

            return (
              <div
                key={tier}
                className={
                  isCurrent
                    ? "relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#FF5500] bg-white p-6 shadow-[0_18px_40px_-18px_rgba(255,85,0,0.28)]"
                    : "flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-polaris transition-colors hover:border-slate-300"
                }
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[14px] font-black uppercase tracking-[0.06em] text-[#111111]">
                      {def.name}
                    </h2>
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5500] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                        <Sparkles className="h-3 w-3" />
                        Actual
                      </span>
                    ) : isFree ? (
                      <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10.5px] font-black text-white">
                        GRATIS
                      </span>
                    ) : isEnterprise ? (
                      <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[10.5px] font-black text-white">
                        A la medida
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-1.5 text-[12px] text-slate-500">
                    {def.audience}
                  </p>

                  <div className="mt-4 flex items-baseline gap-1">
                    <span
                      className={`font-black tracking-[-0.03em] text-[#111111] ${
                        isEnterprise ? "text-[22px]" : "text-[28px]"
                      }`}
                    >
                      {displayPrice}
                    </span>
                    {!isEnterprise ? (
                      <span className="text-[12px] font-bold text-slate-500">
                        {isFree ? "MXN · Sin costo" : isAnnual ? "MXN / año" : "MXN / mes"}
                      </span>
                    ) : null}
                  </div>
                  {isAnnual ? (
                    <p className="mt-1 text-[11px] font-bold text-emerald-700">
                      Ahorras ${def.annualSavingsMxn.toLocaleString("es-MX")} · 2 meses gratis
                    </p>
                  ) : null}

                  <p className="mt-3 border-t border-slate-100 pt-3 text-[13px] leading-relaxed text-slate-600">
                    {def.tagline}
                  </p>

                  <ul className="mt-4 space-y-2">
                    {def.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[12.5px] text-slate-700"
                      >
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF5500]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 space-y-2">
                  {isEnterprise && !isCurrent ? (
                    <Link
                      href="/contact"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#111111] px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-black"
                    >
                      <span>Cotizar con asesor</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isCurrent || updatingTier !== null}
                        onClick={() => handleSwitchPlan(tier)}
                        className={
                          isCurrent
                            ? "w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-[13px] font-bold text-slate-400"
                            : "inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,85,0,0.55)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
                        }
                      >
                        <span>
                          {isCurrent
                            ? "Plan activo"
                            : isBusy
                              ? "Cambiando..."
                              : `Activar ${def.name}`}
                        </span>
                        {!isCurrent && !isBusy ? (
                          <ArrowRight className="h-3.5 w-3.5" />
                        ) : null}
                      </button>

                      {tier !== "free" && !isEnterprise ? (
                        <Link
                          href={`/store?plan=${tier}${
                            billing === "annual" ? "&billing=annual" : ""
                          }`}
                          className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-center text-[12px] font-bold text-[#111111] transition-colors hover:border-[#111111] hover:bg-slate-50"
                        >
                          Configurar pedido {def.shortName}
                        </Link>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add-on: Chads AI Pro (Consultas Adicionales IA) */}
        <section
          id="ai-pro"
          className="relative overflow-hidden rounded-3xl border border-[#111111] bg-[#111111] p-6 text-white shadow-xl sm:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5500]/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FF7A33] ring-1 ring-[#FF5500]/40">
                <Sparkles className="h-3 w-3" />
                Add-on Opcional · Consultas Extra IA
              </span>
              <h2 className="text-xl font-black tracking-tight text-white">
                Chads AI Pro · +$149 MXN / mes
              </h2>
              <p className="max-w-2xl text-[13px] leading-relaxed text-zinc-300">
                La <strong className="text-white">configuración de tu SaaS con el Agente Chads</strong> (perfil, tarjetas NFC, agenda y CRM) ya está{" "}
                <strong className="text-emerald-400">incluida en todos los planes</strong>.
                Agrega <strong>Chads AI Pro</strong> cuando quieras{" "}
                <strong>+500 consultas comerciales al mes</strong>: Concierge IA 24/7 en tu tarjeta pública, redacción personalizada de seguimiento por WhatsApp/correo y consultas analíticas avanzadas.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
              <Link
                href="/dashboard/assistant"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#C2410C]"
              >
                Probar Agente Chads
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="https://wa.me/525512345678?text=Hola%2C%20quiero%20activar%20el%20Add-on%20Chads%20AI%20Pro%20(%2B%24149%20MXN%2Fmes)"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/5 px-5 py-2 text-[12px] font-bold text-white transition-colors hover:bg-white/10"
              >
                Activar Add-on AI Pro
              </a>
            </div>
          </div>
        </section>
      </div>
    </PolarisShell>
  );
}
