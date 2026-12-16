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

          <Link
            href={`/store?plan=${currentTier === "free" ? "solo" : currentTier}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-black"
          >
            <ShoppingBag className="h-4 w-4 text-[#FF5500]" />
            <span>Pedir hardware NFC</span>
          </Link>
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
            const [priceValue, priceUnit] = def.priceLabel.split(" / ");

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
                    ) : null}
                  </div>

                  <p className="mt-1.5 text-[12px] text-slate-500">
                    {def.audience}
                  </p>

                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-[28px] font-black tracking-[-0.03em] text-[#111111]">
                      {priceValue.replace(" MXN", "")}
                    </span>
                    <span className="text-[12px] font-bold text-slate-500">
                      MXN / {priceUnit ?? "mes"}
                    </span>
                  </div>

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

                  {tier !== "free" ? (
                    <Link
                      href={`/store?plan=${tier}`}
                      className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-center text-[12px] font-bold text-[#111111] transition-colors hover:border-[#111111] hover:bg-slate-50"
                    >
                      Configurar hardware {def.shortName}
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </PolarisShell>
  );
}
