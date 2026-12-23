"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CreditCard,
  Layers,
  Loader2,
  LogOut,
  Sparkles,
  UserCircle2,
  Users,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import type { PlanTier } from "@/lib/plans/entitlements";
import type { EcommercePlatform } from "@/lib/types/database";
import {
  DEMO_INDUSTRY_PRESETS,
  extractInitials,
  type DemoClientBrief,
} from "@/lib/demo/brief";
import type { SalesRepProfile } from "@/lib/demo/sales-rep";
import { saveDemoTourState } from "@/components/demo-guided-tour";

interface DemoSetupClientProps {
  initialPlan: PlanTier;
  initialBrief: DemoClientBrief | null;
  salesRep: SalesRepProfile;
}

const PRODUCT_OPTIONS: Array<{
  tier: PlanTier;
  name: string;
  price: string;
  shortDesc: string;
  startScreenLabel: string;
  Icon: typeof UserCircle2;
}> = [
  {
    tier: "free",
    name: "Chad Free",
    price: "$0/mes",
    shortDesc: "Perfil digital + QR",
    startScreenLabel: "Inicia en Mi Perfil Digital",
    Icon: UserCircle2,
  },
  {
    tier: "solo",
    name: "Chad Solo",
    price: "$99/mes",
    shortDesc: "Tarjeta física + CRM + IA",
    startScreenLabel: "Inicia en Mis Tarjetas",
    Icon: CreditCard,
  },
  {
    tier: "teams",
    name: "Chad Teams",
    price: "$890/mes",
    shortDesc: "Expos, restaurantes y equipos",
    startScreenLabel: "Inicia en Panel de Equipo B2B",
    Icon: Users,
  },
  {
    tier: "omni",
    name: "Chads Enterprise",
    price: "A la medida",
    shortDesc: "Sucursales + Shopify/Tiendanube",
    startScreenLabel: "Inicia en Atribución Enterprise",
    Icon: Layers,
  },
];

const BRAND_SWATCHES = [
  "#FF5500",
  "#111111",
  "#0F766E",
  "#1D4ED8",
  "#7C3AED",
  "#BE123C",
];

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function DemoSetupClient({
  initialPlan,
  initialBrief,
  salesRep,
}: DemoSetupClientProps) {
  const router = useRouter();

  const [primaryProduct, setPrimaryProduct] = useState<PlanTier>(initialPlan);
  const [companyName, setCompanyName] = useState(
    initialBrief?.companyName ?? DEMO_INDUSTRY_PRESETS[0].companyName
  );
  const [industry, setIndustry] = useState(
    initialBrief?.industry ?? DEMO_INDUSTRY_PRESETS[0].industry
  );
  const [brandColor, setBrandColor] = useState(
    initialBrief?.brandColor ?? "#FF5500"
  );
  const [contactName, setContactName] = useState(
    initialBrief?.contactName ?? DEMO_INDUSTRY_PRESETS[0].contactName
  );
  const [contactRole, setContactRole] = useState(
    initialBrief?.contactRole ?? DEMO_INDUSTRY_PRESETS[0].contactRole
  );
  const [city, setCity] = useState(
    initialBrief?.city ?? DEMO_INDUSTRY_PRESETS[0].city
  );
  const [phone, setPhone] = useState(
    initialBrief?.phone ?? DEMO_INDUSTRY_PRESETS[0].phone
  );
  const [email, setEmail] = useState(
    initialBrief?.email ?? DEMO_INDUSTRY_PRESETS[0].email
  );
  const [websiteUrl, setWebsiteUrl] = useState(
    initialBrief?.websiteUrl ?? DEMO_INDUSTRY_PRESETS[0].websiteUrl
  );
  const [ecommercePlatform, setEcommercePlatform] = useState<EcommercePlatform>(
    initialBrief?.ecommercePlatform ?? "shopify"
  );
  const [branch1, setBranch1] = useState(
    initialBrief?.branches?.[0] ?? DEMO_INDUSTRY_PRESETS[0].branches[0]
  );
  const [branch2, setBranch2] = useState(
    initialBrief?.branches?.[1] ?? DEMO_INDUSTRY_PRESETS[0].branches[1]
  );
  const [sellersCsv, setSellersCsv] = useState(
    (initialBrief?.sellers ?? DEMO_INDUSTRY_PRESETS[0].sellers)
      .map((s) => s.name)
      .join(", ")
  );

  const [enableGuidedTour, setEnableGuidedTour] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyPreset(presetId: string) {
    const preset = DEMO_INDUSTRY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setCompanyName(preset.companyName);
    setIndustry(preset.industry);
    setBrandColor(preset.brandColor);
    setContactName(preset.contactName);
    setContactRole(preset.contactRole);
    setCity(preset.city);
    setPhone(preset.phone);
    setEmail(preset.email);
    setWebsiteUrl(preset.websiteUrl);
    setEcommercePlatform(preset.ecommercePlatform);
    setBranch1(preset.branches[0] ?? "Sucursal Principal");
    setBranch2(preset.branches[1] ?? "Showroom Norte");
    setSellersCsv(preset.sellers.map((s) => s.name).join(", "));
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleStartDemo(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const parsedSellers = sellersCsv
        .split(",")
        .map((name, idx) => ({
          name: name.trim(),
          role: idx === 0 ? contactRole || "Director Comercial" : "Ejecutivo Comercial",
          city: city || "Monterrey, NL",
        }))
        .filter((s) => s.name.length > 0);

      const res = await fetch("/api/demo/prepare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryProduct,
          companyName,
          industry,
          brandColor,
          contactName,
          contactRole,
          city,
          phone,
          email,
          websiteUrl,
          ecommercePlatform,
          branches: [branch1, branch2].map((b) => b.trim()).filter(Boolean),
          sellers:
            parsedSellers.length > 0
              ? parsedSellers
              : [{ name: contactName, role: contactRole, city }],
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "No se pudo preparar la demo.");
        return;
      }

      if (enableGuidedTour) {
        saveDemoTourState({ active: true, stepIndex: 0 });
      } else {
        saveDemoTourState({ active: false, stepIndex: 0 });
      }

      router.push(data.nextRoute);
      router.refresh();
    } catch {
      setError("Error de conexión al preparar la demo.");
    } finally {
      setSubmitting(false);
    }
  }

  const selectedProductInfo =
    PRODUCT_OPTIONS.find((p) => p.tier === primaryProduct) ?? PRODUCT_OPTIONS[1];

  return (
    <div className="bg-blueprint-grid flex min-h-screen flex-col font-lato text-[#111111]">
      {/* Compact Header (56px) */}
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <ChadsLogo variant="lockup" size="sm" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-2.5 py-0.5 text-[10.5px] font-black tracking-wide text-white">
              <Sparkles className="h-3 w-3 text-[#FF5500]" />
              DEMO · VENDEDOR #{salesRep.salesId}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="hidden text-[11px] font-bold text-slate-400 lg:inline">
              Llenado rápido:
            </span>
            {DEMO_INDUSTRY_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 transition-colors hover:border-[#FF5500] hover:text-[#FF5500]"
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Cambiar de vendedor"
              className="ml-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-500 hover:border-slate-300 hover:text-[#111111]"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Single-Fold Main Workspace (zero scroll on desktop!) */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-4 sm:px-6">
        <form onSubmit={handleStartDemo} className="w-full space-y-3.5">
          {/* 1. Product Selector Row (4 compact horizontal cards) */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {PRODUCT_OPTIONS.map((prod) => {
              const Icon = prod.Icon;
              const selected = primaryProduct === prod.tier;
              return (
                <button
                  key={prod.tier}
                  type="button"
                  onClick={() => setPrimaryProduct(prod.tier)}
                  className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                    selected
                      ? "border-[#FF5500] bg-white ring-2 ring-[#FF5500]/20 shadow-sm"
                      : "border-slate-200/90 bg-white/90 hover:border-slate-300"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      selected
                        ? "bg-[#FF5500] text-white"
                        : "bg-[#111111] text-[#FF5500]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[14px] font-black text-[#111111]">
                        {prod.name}
                      </span>
                      <span className="text-[11.5px] font-bold text-[#FF5500]">
                        {prod.price}
                      </span>
                    </div>
                    <p className="truncate text-[11.5px] text-slate-500">
                      {prod.shortDesc}
                    </p>
                  </div>
                  {selected ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF5500] text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* 2. Split Single-Fold Body */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* LEFT (7 cols): Client Data — Compact grid */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs lg:col-span-7 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[13px] font-black text-[#111111]">
                  <Building2 className="h-4 w-4 text-[#FF5500]" />
                  <span>Datos del cliente para la reunión</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Se comparte en los 4 productos
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Empresa / Marca *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Grupo Regio Desarrollos"
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Industria / Giro
                  </label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    placeholder="Bienes Raíces, Retail Moda..."
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
              </div>

              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Titular / Contacto *
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Puesto
                  </label>
                  <input
                    type="text"
                    value={contactRole}
                    onChange={(e) => setContactRole(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
              </div>

              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    WhatsApp
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Correo
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Sitio web
                  </label>
                  <input
                    type="text"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
              </div>

              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Vendedores del equipo (separados por coma)
                  </label>
                  <input
                    type="text"
                    value={sellersCsv}
                    onChange={(e) => setSellersCsv(e.target.value)}
                    placeholder="Alejandro Garza, Valeria Cantú, Rodrigo Leal"
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Tienda (Omni)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["shopify", "tiendanube"] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => setEcommercePlatform(plat)}
                        className={`rounded-lg border py-1.5 text-[12px] font-bold ${
                          ecommercePlatform === plat
                            ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                            : "border-slate-200 bg-[#F8FAFC] text-slate-600"
                        }`}
                      >
                        {plat === "shopify" ? "Shopify" : "Tiendanube"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 grid items-center gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Sucursal 1
                  </label>
                  <input
                    type="text"
                    value={branch1}
                    onChange={(e) => setBranch1(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[12.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Sucursal 2
                  </label>
                  <input
                    type="text"
                    value={branch2}
                    onChange={(e) => setBranch2(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[12.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600">
                    Color de marca
                  </label>
                  <div className="flex items-center gap-1.5">
                    {BRAND_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setBrandColor(swatch)}
                        className={`h-6 w-6 rounded-full border-2 ${
                          brandColor.toUpperCase() === swatch
                            ? "scale-110 border-[#111111]"
                            : "border-white shadow-xs"
                        }`}
                        style={{ backgroundColor: swatch }}
                        aria-label={swatch}
                      />
                    ))}
                    <input
                      type="color"
                      value={brandColor}
                      onChange={(e) => setBrandColor(e.target.value)}
                      className="h-6 w-7 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* RIGHT (5 cols): Personalized Authenticated Sales Rep Panel + Immediate CTA */}
            <section className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs lg:col-span-5 sm:p-5">
              <div className="space-y-3">
                {/* Personalized Sales Rep Card (auto-resolved from @chads.mx login) */}
                <div className="rounded-2xl border border-slate-200/90 bg-[#111111] p-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF5500] text-[13px] font-black text-white">
                        {extractInitials(salesRep.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-black text-white">
                          {salesRep.fullName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-zinc-400">
                          {salesRep.email}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF5500]/20 px-2.5 py-1 font-mono text-[11.5px] font-black text-[#FF8547] ring-1 ring-[#FF5500]/40">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Sales ID #{salesRep.salesId}
                    </span>
                  </div>

                  {/* Personal Sales Rep Metrics */}
                  <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
                    <div className="rounded-lg bg-white/5 px-2 py-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Ligas UTM
                      </p>
                      <p className="mt-0.5 text-[15px] font-black text-white">
                        {salesRep.stats.linksSent}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/5 px-2 py-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Ventas
                      </p>
                      <p className="mt-0.5 text-[15px] font-black text-white">
                        {salesRep.stats.ordersCount}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/5 px-2 py-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Atribuido
                      </p>
                      <p className="mt-0.5 truncate text-[13.5px] font-black text-[#FF8547]">
                        {formatMxn(salesRep.stats.revenueMxn)}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 truncate font-mono text-[10.5px] text-zinc-400">
                    Tu liga UTM: chads.mx/{primaryProduct === "free" ? "register" : "store"}?plan={primaryProduct}&amp;sales_id={salesRep.salesId}
                  </p>
                </div>

                {/* Selected Product Initial Screen Indicator */}
                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Punto de inicio elegido
                  </p>
                  <p className="mt-0.5 text-[13px] font-black text-[#111111]">
                    {selectedProductInfo.name} · {selectedProductInfo.startScreenLabel}
                  </p>
                </div>

                {/* Spotlight Tour Checkbox */}
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#FFD6C2] bg-[#FFF5F0] px-3.5 py-2.5">
                  <input
                    type="checkbox"
                    checked={enableGuidedTour}
                    onChange={(e) => setEnableGuidedTour(e.target.checked)}
                    className="h-4 w-4 accent-[#FF5500]"
                  />
                  <span className="text-[12.5px] font-bold text-[#111111]">
                    Guía paso a paso (spotlight) activada
                  </span>
                </label>
              </div>

              {error ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700">
                  {error}
                </div>
              ) : null}

              {/* Immediate Above-The-Fold Primary CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 py-3 text-[14.5px] font-black text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.7)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Preparando {selectedProductInfo.name}...</span>
                  </>
                ) : (
                  <>
                    <span>Iniciar Demo de {selectedProductInfo.name}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </section>
          </div>
        </form>
      </main>
    </div>
  );
}
