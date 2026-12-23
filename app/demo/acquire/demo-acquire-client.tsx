"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Layers,
  Loader2,
  Minus,
  Nfc,
  Plus,
  ShoppingBag,
  Sparkles,
  UserCircle2,
  Users,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import { ChadsLogo } from "@/components/chads-logo";
import type { PlanTier } from "@/lib/plans/entitlements";
import type { NfcCardFinish, NfcDeviceType } from "@/lib/types/database";
import type { DemoClientBrief } from "@/lib/demo/brief";

interface DemoAcquireClientProps {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
  };
  userEmail: string | null;
  mode: "live" | "demo";
  initialPlan: PlanTier;
  brief: DemoClientBrief | null;
}

const FINISH_OPTIONS: Array<{
  id: NfcCardFinish;
  label: string;
  bg: string;
  text: string;
}> = [
  { id: "matte_black", label: "Negro Mate", bg: "#111111", text: "#FFFFFF" },
  { id: "chads_orange", label: "Naranja Chads", bg: "#FF5500", text: "#FFFFFF" },
  { id: "frost_white", label: "Blanco Mate", bg: "#F8FAFC", text: "#111111" },
];

export function DemoAcquireClient({
  org,
  userEmail,
  mode,
  initialPlan,
  brief,
}: DemoAcquireClientProps) {
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>(initialPlan);
  const [soloDevice, setSoloDevice] = useState<"card" | "keychain">("card");
  const [teamsDevice, setTeamsDevice] = useState<"card" | "keychain">("card");
  const [teamsCount, setTeamsCount] = useState(10);
  const [omniCards, setOmniCards] = useState(6);
  const [omniTotems, setOmniTotems] = useState(2);
  const [omniKeychains, setOmniKeychains] = useState(4);
  const [finish, setFinish] = useState<NfcCardFinish>("matte_black");
  const [personalized, setPersonalized] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [orderResult, setOrderResult] = useState<{
    orderNumber: string;
    planTier: PlanTier;
    tagCode: string;
  } | null>(null);

  const companyName = brief?.companyName ?? org.name;
  const contactName = brief?.contactName ?? "Titular de Tarjeta";
  const brandColor = brief?.brandColor ?? org.brandColor ?? "#FF5500";

  // Price calculation matching real chads.mx catalog
  const monthlyPrice =
    selectedPlan === "free"
      ? 0
      : selectedPlan === "solo"
        ? 199
        : selectedPlan === "teams"
          ? 890
          : 2490;

  let hardwareTotal = 0;
  let personalizationPrice = 0;
  let summaryLabel = "Cuenta 100% digital (sin envío físico)";

  if (selectedPlan === "solo") {
    hardwareTotal = soloDevice === "card" ? 499 : 399;
    personalizationPrice = personalized ? 149 : 0;
    summaryLabel = soloDevice === "card" ? "1 Tarjeta NFC" : "1 Llavero NFC";
  } else if (selectedPlan === "teams") {
    const base10 = teamsDevice === "card" ? 4490 : 3990;
    const extraUnit = teamsDevice === "card" ? 349 : 299;
    hardwareTotal = base10 + Math.max(0, teamsCount - 10) * extraUnit;
    personalizationPrice = personalized ? 990 : 0;
    summaryLabel = `${teamsCount} ${teamsDevice === "card" ? "Tarjetas NFC" : "Llaveros NFC"} corporativos`;
  } else if (selectedPlan === "omni") {
    hardwareTotal = omniCards * 349 + omniTotems * 890 + omniKeychains * 299;
    personalizationPrice = personalized ? 1290 : 0;
    summaryLabel = `${omniCards} Tarjetas · ${omniTotems} Mini Tótems · ${omniKeychains} Llaveros`;
  }

  const totalToday = monthlyPrice + hardwareTotal + personalizationPrice;

  const activeFinish =
    FINISH_OPTIONS.find((f) => f.id === finish) ?? FINISH_OPTIONS[0];

  const primaryDeviceType: NfcDeviceType =
    selectedPlan === "solo"
      ? soloDevice
      : selectedPlan === "teams"
        ? teamsDevice
        : omniTotems > 0
          ? "totem"
          : "card";

  async function handleSimulatePurchase() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/demo/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "acquire_order",
          planTier: selectedPlan,
          deviceType: primaryDeviceType,
          cardFinish: finish,
          personalized,
          companyName,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setOrderResult({
          orderNumber: data.orderNumber ?? "DEMO-2026",
          planTier: selectedPlan,
          tagCode: data.tagCode ?? "CHD-1001",
        });
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const nextCardRoute =
    selectedPlan === "teams"
      ? "/dashboard/team"
      : selectedPlan === "omni"
        ? "/dashboard/cards"
        : "/dashboard/my-card";

  const nextOpsRoute =
    selectedPlan === "omni" ? "/dashboard" : "/dashboard/crm";

  return (
    <PolarisShell
      activeNav="plans"
      orgName={companyName}
      orgSlug={org.slug}
      planTier={orderResult?.planTier ?? selectedPlan}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Paso 1 · Adquisición y Hardware NFC"
      headerMeta={companyName}
      headerStatus="Simulador Demo"
    >
      <div className="space-y-6">
        {/* Success Confirmation Flow */}
        {orderResult ? (
          <section
            data-tour="acquire-preview"
            className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm"
          >
            <div className="bg-[#111111] px-6 py-7 text-white sm:px-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-[12px] font-black text-emerald-400 ring-1 ring-emerald-400/30">
                <CheckCircle2 className="h-4 w-4" />
                <span>Adquisición simulada completada · Pedido #{orderResult.orderNumber}</span>
              </div>
              <h1 className="mt-4 text-[26px] font-black tracking-[-0.02em] sm:text-[32px]">
                ¡Listo! La cuenta de {companyName} ya tiene activo su plan y hardware NFC.
              </h1>
              <p className="mt-2 max-w-2xl text-[14.5px] text-slate-300">
                Configuramos automáticamente tu entorno ({summaryLabel}) sin cargos reales. Ahora
                continúa con la demo paso a paso: configura el perfil digital, administra las
                tarjetas NFC y prueba las operaciones y seguimiento en vivo.
              </p>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-3 sm:p-8">
              <Link
                href="/dashboard/profile"
                className="group flex flex-col justify-between rounded-2xl border border-[#FF5500] bg-[#FFF5F0] p-5 transition-all hover:-translate-y-0.5"
              >
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#FF5500]">
                    Paso 2 · Configuración
                  </span>
                  <h2 className="mt-1.5 text-[17px] font-black text-[#111111]">
                    Configurar Perfil y Marca
                  </h2>
                  <p className="mt-1 text-[13px] text-slate-600">
                    Edita banner, foto, botones y vista previa Móvil / Tablet / Web de{" "}
                    {contactName}.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-black text-[#FF5500]">
                  Ir a Mi Perfil <ArrowRight className="h-4 w-4" />
                </span>
              </Link>

              <Link
                href={nextCardRoute}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#111111]"
              >
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Paso 3 · Hardware NFC
                  </span>
                  <h2 className="mt-1.5 text-[17px] font-black text-[#111111]">
                    Configurar Tarjetas NFC
                  </h2>
                  <p className="mt-1 text-[13px] text-slate-600">
                    Personaliza destino del toque, asigna/reasigna ejecutivos y descarga el QR.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-black text-[#111111]">
                  Ir a Tarjetas <ArrowRight className="h-4 w-4" />
                </span>
              </Link>

              <Link
                href={nextOpsRoute}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#111111]"
              >
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Paso 4 · Seguimiento
                  </span>
                  <h2 className="mt-1.5 text-[17px] font-black text-[#111111]">
                    Operaciones y CRM en Vivo
                  </h2>
                  <p className="mt-1 text-[13px] text-slate-600">
                    Revisa prospectos capturados, mueve etapas de seguimiento y mide ventas.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-black text-[#111111]">
                  Ir a Operaciones <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Intro Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5">
              <div>
                <p className="text-[11.5px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
                  Flujo de Adquisición · Demo para {companyName}
                </p>
                <h1 className="mt-1 text-[22px] font-black tracking-[-0.02em] text-[#111111]">
                  Configura el plan, hardware NFC y personalización
                </h1>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                <Sparkles className="h-3.5 w-3.5" />
                Modo simulación · Sin cobro real
              </span>
            </div>

            {/* Plan Selector Row */}
            <div data-tour="acquire-plans" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  { tier: "free", label: "Chad Free", price: "Gratis", desc: "Sin costo", Icon: UserCircle2 },
                  { tier: "solo", label: "Chad Solo", price: "$99/mes", desc: "Tarjeta física + CRM + IA", Icon: CreditCard },
                  { tier: "teams", label: "Chad Teams", price: "$890/mes", desc: "10+ tarjetas B2B", Icon: Users },
                  { tier: "omni", label: "Chads Enterprise", price: "A la medida", desc: "Tarjetas + Mini Tótem", Icon: Layers },
                ] as const
              ).map((item) => {
                const Icon = item.Icon;
                const active = selectedPlan === item.tier;
                return (
                  <button
                    key={item.tier}
                    type="button"
                    onClick={() => setSelectedPlan(item.tier)}
                    className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? "border-[#FF5500] bg-white ring-2 ring-[#FF5500]/20"
                        : "border-slate-200 bg-white/90 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active ? "bg-[#FF5500] text-white" : "bg-[#111111] text-[#FF5500]"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-black text-[#111111]">{item.label}</p>
                      <p className="text-[12px] font-bold text-[#FF5500]">{item.price}</p>
                      <p className="truncate text-[11.5px] text-slate-500">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Main Configurator + Live NFC Card Preview */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div
                data-tour="acquire-hardware"
                className="space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 lg:col-span-7"
              >
                {selectedPlan === "free" ? (
                  <div className="space-y-3 py-4">
                    <h2 className="text-[18px] font-black text-[#111111]">
                      Activación digital inmediata ($0 MXN)
                    </h2>
                    <p className="text-[14px] leading-relaxed text-slate-600">
                      Con <strong>Chad Free</strong> el cliente crea su cuenta gratis en segundos y
                      obtiene su perfil digital en <code>id.chads.mx</code>, código QR y descarga de
                      contacto vCard. En cualquier momento puede agregar hardware NFC.
                    </p>
                  </div>
                ) : null}

                {selectedPlan === "solo" ? (
                  <div className="space-y-4">
                    <h2 className="text-[17px] font-black text-[#111111]">
                      1. Elige tu dispositivo NFC
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setSoloDevice("card")}
                        className={`rounded-2xl border p-4 text-left ${
                          soloDevice === "card"
                            ? "border-[#FF5500] bg-[#FFF5F0]"
                            : "border-slate-200 bg-[#F8FAFC]"
                        }`}
                      >
                        <CreditCard className="h-5 w-5 text-[#FF5500]" />
                        <p className="mt-2 text-[15px] font-black text-[#111111]">Tarjeta NFC</p>
                        <p className="text-[12.5px] text-slate-600">$499 MXN · Pago único</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSoloDevice("keychain")}
                        className={`rounded-2xl border p-4 text-left ${
                          soloDevice === "keychain"
                            ? "border-[#FF5500] bg-[#FFF5F0]"
                            : "border-slate-200 bg-[#F8FAFC]"
                        }`}
                      >
                        <KeyRound className="h-5 w-5 text-[#FF5500]" />
                        <p className="mt-2 text-[15px] font-black text-[#111111]">Llavero NFC</p>
                        <p className="text-[12.5px] text-slate-600">$399 MXN · Pago único</p>
                      </button>
                    </div>
                  </div>
                ) : null}

                {selectedPlan === "teams" ? (
                  <div className="space-y-4">
                    <h2 className="text-[17px] font-black text-[#111111]">
                      1. Configura tu flota B2B (mínimo 10 unidades)
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setTeamsDevice("card")}
                        className={`rounded-2xl border p-4 text-left ${
                          teamsDevice === "card"
                            ? "border-[#FF5500] bg-[#FFF5F0]"
                            : "border-slate-200 bg-[#F8FAFC]"
                        }`}
                      >
                        <p className="text-[15px] font-black text-[#111111]">Tarjetas NFC B2B</p>
                        <p className="text-[12px] text-slate-600">Base 10: $4,490 · Extra: $349</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTeamsDevice("keychain")}
                        className={`rounded-2xl border p-4 text-left ${
                          teamsDevice === "keychain"
                            ? "border-[#FF5500] bg-[#FFF5F0]"
                            : "border-slate-200 bg-[#F8FAFC]"
                        }`}
                      >
                        <p className="text-[15px] font-black text-[#111111]">Llaveros NFC B2B</p>
                        <p className="text-[12px] text-slate-600">Base 10: $3,990 · Extra: $299</p>
                      </button>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                      <div>
                        <p className="text-[14px] font-black text-[#111111]">
                          Cantidad de dispositivos para {companyName}
                        </p>
                        <p className="text-[12px] text-slate-500">
                          Incluye 10 base + {Math.max(0, teamsCount - 10)} extras
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setTeamsCount((c) => Math.max(10, c - 1))}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white hover:border-[#111111]"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center text-[16px] font-black">
                          {teamsCount}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTeamsCount((c) => Math.min(200, c + 5))}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white hover:border-[#111111]"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {selectedPlan === "omni" ? (
                  <div className="space-y-4">
                    <h2 className="text-[17px] font-black text-[#111111]">
                      1. Combina hardware para sucursales de {companyName}
                    </h2>
                    {[
                      {
                        label: "Tarjetas NFC de vendedor",
                        price: "$349 MXN c/u",
                        value: omniCards,
                        set: setOmniCards,
                      },
                      {
                        label: "Mini Tótem NFC de mostrador",
                        price: "$890 MXN c/u",
                        value: omniTotems,
                        set: setOmniTotems,
                      },
                      {
                        label: "Llaveros NFC de piso de venta",
                        price: "$299 MXN c/u",
                        value: omniKeychains,
                        set: setOmniKeychains,
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3"
                      >
                        <div>
                          <p className="text-[14px] font-bold text-[#111111]">{row.label}</p>
                          <p className="text-[12px] text-slate-500">{row.price}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => row.set((v) => Math.max(0, v - 1))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-[15px] font-black">
                            {row.value}
                          </span>
                          <button
                            type="button"
                            onClick={() => row.set((v) => Math.min(100, v + 1))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Finish & Personalization (for paid hardware plans) */}
                {selectedPlan !== "free" ? (
                  <>
                    <div className="border-t border-slate-100 pt-4">
                      <h3 className="text-[14px] font-black text-[#111111]">
                        2. Acabado físico (100% NFC sin contacto)
                      </h3>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {FINISH_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFinish(opt.id)}
                            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-bold ${
                              finish === opt.id
                                ? "border-[#FF5500] bg-[#FFF5F0] text-[#111111]"
                                : "border-slate-200 bg-white text-slate-600"
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-slate-300"
                              style={{ backgroundColor: opt.bg }}
                            />
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={personalized}
                          onChange={(e) => setPersonalized(e.target.checked)}
                          className="mt-1 h-4 w-4 accent-[#FF5500]"
                        />
                        <div>
                          <p className="text-[14px] font-black text-[#111111]">
                            Personalización con marca de {companyName}
                          </p>
                          <p className="text-[12.5px] text-slate-500">
                            Grabado láser / impresión UV con logotipo, nombre y color corporativo.
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[13px] font-black text-[#FF5500]">
                        +$
                        {(selectedPlan === "solo"
                          ? 149
                          : selectedPlan === "teams"
                            ? 990
                            : 1290
                        ).toLocaleString("es-MX")}{" "}
                        MXN
                      </span>
                    </label>
                  </>
                ) : null}
              </div>

              {/* Right Column: Live Pure-NFC Card Preview & Order Summary */}
              <div data-tour="acquire-preview" className="space-y-5 lg:col-span-5">
                {/* Pure Contactless NFC Visual (zero metallic bank chip!) */}
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6">
                  <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">
                    Vista previa tarjeta NFC · {companyName}
                  </p>
                  <div
                    className="relative mt-3 flex aspect-[1.586/1] flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-xl"
                    style={{
                      backgroundColor: activeFinish.bg,
                      color: activeFinish.text,
                      border:
                        finish === "frost_white"
                          ? "1px solid #E2E8F0"
                          : "1px solid rgba(255,255,255,0.12)",
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-35 blur-2xl"
                      style={{ backgroundColor: brandColor }}
                    />
                    <div className="relative flex items-center justify-between">
                      <span className="text-[15px] font-black tracking-tight">
                        {personalized ? companyName : "chads.mx"}
                      </span>
                      <Nfc className="h-6 w-6 opacity-80" />
                    </div>
                    <div className="relative flex items-end justify-between">
                      <div>
                        <p className="text-[13px] font-bold opacity-95">{contactName}</p>
                        <p className="text-[11px] opacity-65">
                          {brief?.contactRole ?? "Tarjeta NFC sin contacto"}
                        </p>
                      </div>
                      <div className="opacity-90">
                        <ChadsLogo
                          variant="mark"
                          size="xs"
                          tone={
                            finish === "frost_white"
                              ? "light"
                              : finish === "chads_orange"
                                ? "orange"
                                : "dark"
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Order Summary & Simulate CTA */}
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6">
                  <h3 className="text-[15px] font-black text-[#111111]">
                    Resumen de inversión (MXN)
                  </h3>
                  <dl className="mt-4 space-y-2.5 text-[13.5px]">
                    <div className="flex justify-between text-slate-600">
                      <dt>Plan mensual ({selectedPlan.toUpperCase()})</dt>
                      <dd className="font-bold text-[#111111]">
                        ${monthlyPrice.toLocaleString("es-MX")} MXN
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>{summaryLabel}</dt>
                      <dd className="font-bold text-[#111111]">
                        ${hardwareTotal.toLocaleString("es-MX")} MXN
                      </dd>
                    </div>
                    {personalizationPrice > 0 ? (
                      <div className="flex justify-between text-slate-600">
                        <dt>Servicio de personalización</dt>
                        <dd className="font-bold text-[#111111]">
                          ${personalizationPrice.toLocaleString("es-MX")} MXN
                        </dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between border-t border-slate-100 pt-3 text-[16px] font-black text-[#111111]">
                      <dt>Total inicial estimado</dt>
                      <dd className="text-[#FF5500]">
                        ${totalToday.toLocaleString("es-MX")} MXN
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={handleSimulatePurchase}
                    disabled={submitting}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 py-3.5 text-[14.5px] font-black text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Activando pedido demo...</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        <span>Simular adquisición y activar</span>
                        <Check className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </PolarisShell>
  );
}
