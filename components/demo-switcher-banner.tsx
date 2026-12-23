"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Layers,
  Loader2,
  MessageCircle,
  PlayCircle,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  UserCircle2,
  Users,
  X,
  Zap,
} from "lucide-react";
import type { PlanTier } from "@/lib/plans/entitlements";
import {
  DEMO_ACCOUNT_EMAIL,
  extractInitials,
  normalizePhoneDigits,
  readClientDemoBrief,
  type DemoClientBrief,
} from "@/lib/demo/brief";
import { saveDemoTourState } from "@/components/demo-guided-tour";

export { DEMO_ACCOUNT_EMAIL };

interface DemoSwitcherBannerProps {
  userEmail: string | null;
  isDemoSession?: boolean;
  currentPlan: PlanTier;
  orgId?: string;
  orgName?: string;
}

const PRODUCT_LINES: Array<{
  tier: PlanTier;
  step: string;
  label: string;
  shortDesc: string;
  route: string;
  Icon: typeof UserCircle2;
}> = [
  {
    tier: "free",
    step: "1",
    label: "Chad Free",
    shortDesc: "Perfil digital",
    route: "/dashboard/profile",
    Icon: UserCircle2,
  },
  {
    tier: "solo",
    step: "2",
    label: "Chad Solo",
    shortDesc: "NFC + Mini CRM",
    route: "/dashboard/my-card",
    Icon: CreditCard,
  },
  {
    tier: "teams",
    step: "3",
    label: "Chad Teams",
    shortDesc: "Equipos B2B",
    route: "/dashboard/team",
    Icon: Users,
  },
  {
    tier: "omni",
    step: "4",
    label: "Chads Enterprise",
    shortDesc: "A la medida",
    route: "/dashboard",
    Icon: Layers,
  },
];

export function DemoSwitcherBanner({
  userEmail,
  isDemoSession = false,
  currentPlan,
  orgId,
  orgName,
}: DemoSwitcherBannerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [switchingTier, setSwitchingTier] = useState<PlanTier | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);
  const [brief, setBrief] = useState<DemoClientBrief | null>(null);

  // "Adquirir producto" Personalized Salesman UTM Link Modal (zero manual inputs!)
  const [showAcquireModal, setShowAcquireModal] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [resolvedSalesId, setResolvedSalesId] = useState<string | null>(null);
  const [resolvedRepName, setResolvedRepName] = useState<string | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [linkSavedNote, setLinkSavedNote] = useState<string | null>(null);

  useEffect(() => {
    const parsed = readClientDemoBrief();
    setBrief(parsed);
    if (parsed?.salesId) setResolvedSalesId(parsed.salesId);
    if (parsed?.salesRepName) setResolvedRepName(parsed.salesRepName);
  }, [pathname, currentPlan]);

  const showBanner =
    isDemoSession ||
    (Boolean(userEmail) &&
      userEmail!.trim().toLowerCase() === DEMO_ACCOUNT_EMAIL);

  if (!showBanner) {
    return null;
  }

  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";
  const clientLabel = brief?.companyName ?? orgName ?? "Cliente Demo";
  const primaryProduct = brief?.primaryProduct ?? null;
  const activeProductInfo =
    PRODUCT_LINES.find((p) => p.tier === currentPlan) ?? PRODUCT_LINES[1];

  const activeSalesId = resolvedSalesId || brief?.salesId || "1";
  const activeRepName =
    resolvedRepName ||
    brief?.salesRepName ||
    (userEmail ? userEmail.split("@")[0] : "Vendedor Chads");
  const activeRepEmail = brief?.salesRepEmail || userEmail || "";

  const previewHref =
    currentPlan === "teams"
      ? `https://${idDomain}/c/${brief?.teamCardCode ?? "TM-001"}`
      : currentPlan === "omni"
        ? `https://${idDomain}/t/${brief?.omniTagCode ?? "CHD-1001"}`
        : `https://${idDomain}/u/${brief?.profileHandle ?? "sofia-chads"}`;

  const previewLabel =
    currentPlan === "teams"
      ? "Tarjeta B2B (PIN 1234)"
      : currentPlan === "omni"
        ? "Simular tap tienda"
        : "Ver perfil público";

  const cardStepRoute =
    currentPlan === "teams"
      ? "/dashboard/team"
      : currentPlan === "omni"
        ? "/dashboard/cards"
        : "/dashboard/my-card";

  const opsStepRoute =
    currentPlan === "omni" ? "/dashboard" : "/dashboard/crm";

  const flowSteps = [
    {
      num: "1",
      label: "Configuración",
      href: "/dashboard/profile",
      active:
        pathname.startsWith("/dashboard/profile") ||
        pathname.startsWith("/dashboard/settings"),
      Icon: SlidersHorizontal,
    },
    {
      num: "2",
      label: "Tarjetas NFC",
      href: cardStepRoute,
      active:
        pathname.startsWith("/dashboard/my-card") ||
        pathname.startsWith("/dashboard/team") ||
        pathname.startsWith("/dashboard/cards"),
      Icon: CreditCard,
    },
    {
      num: "3",
      label: "Operaciones y Seguimiento",
      href: opsStepRoute,
      active:
        pathname === "/dashboard" || pathname.startsWith("/dashboard/crm"),
      Icon: Activity,
    },
  ];

  /**
   * Switching to ANOTHER product in the top bar:
   * 1. Switches org plan_tier while preserving all client data
   * 2. Navigates straight to that product's initial configuration screen
   * 3. Automatically starts a fresh step-by-step spotlight onboarding for that product!
   */
  async function handleSelectProduct(line: (typeof PRODUCT_LINES)[number]) {
    if (switchingTier) return;

    if (line.tier === currentPlan) {
      saveDemoTourState({ active: true, stepIndex: 0 });
      router.push(line.route);
      router.refresh();
      return;
    }

    setSwitchingTier(line.tier);
    try {
      const res = await fetch("/api/org/plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(orgId ? { org_id: orgId } : {}),
          plan_tier: line.tier,
        }),
      });
      if (res.ok) {
        saveDemoTourState({ active: true, stepIndex: 0 });
        router.push(line.route);
        router.refresh();
      }
    } finally {
      setSwitchingTier(null);
    }
  }

  async function handleLiveSimulate() {
    if (simulating) return;
    setSimulating(true);
    setSimFeedback(null);
    try {
      const action = currentPlan === "omni" ? "omni_sale" : "tap_and_lead";
      const res = await fetch("/api/demo/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ecommercePlatform: brief?.ecommercePlatform ?? "shopify",
          companyName: clientLabel,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setSimFeedback(data.message ?? "Evento simulado en vivo.");
        router.refresh();
        setTimeout(() => setSimFeedback(null), 5500);
      }
    } finally {
      setSimulating(false);
    }
  }

  function buildPreviewUtmUrl(): string {
    const base =
      currentPlan === "free"
        ? "https://chads.mx/register"
        : "https://chads.mx/store";
    const url = new URL(base);
    url.searchParams.set("plan", currentPlan);
    url.searchParams.set("sales_id", activeSalesId);
    if (activeRepName) url.searchParams.set("sales_name", activeRepName);
    url.searchParams.set("utm_source", "chads_demo");
    url.searchParams.set("utm_medium", "salesman");
    const companySlug = clientLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    url.searchParams.set(
      "utm_campaign",
      `demo-${currentPlan}-${companySlug || "mx"}`
    );
    if (clientLabel) url.searchParams.set("company", clientLabel);
    return url.toString();
  }

  async function registerAndUseSalesLink(
    channel: "copy" | "whatsapp" | "direct"
  ) {
    setSavingLink(true);
    setLinkSavedNote(null);
    try {
      const res = await fetch("/api/demo/sales-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientCompany: clientLabel,
          clientContact: brief?.contactName,
          clientPhone: brief?.phone,
          planTier: currentPlan,
          deliveryChannel: channel,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        checkoutUrl?: string;
        salesId?: string;
        salesRepName?: string;
      } | null;

      if (data?.salesId) setResolvedSalesId(data.salesId);
      if (data?.salesRepName) setResolvedRepName(data.salesRepName);

      const finalSalesId = data?.salesId ?? activeSalesId;
      const finalUrl = data?.checkoutUrl ?? buildPreviewUtmUrl();
      setGeneratedUrl(finalUrl);
      setLinkSavedNote(
        `Enlace personalizado listo con asesoría de ${data?.salesRepName ?? activeRepName} (#${finalSalesId}).`
      );

      if (channel === "copy") {
        await navigator.clipboard?.writeText(finalUrl).catch(() => {});
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      } else if (channel === "whatsapp") {
        const digits = brief?.phone ? normalizePhoneDigits(brief.phone) : "";
        const msg = `Hola ${brief?.contactName ?? ""}, aquí tienes tu enlace personalizado para adquirir ${activeProductInfo.label} de chads.mx para ${clientLabel}: ${finalUrl}`;
        const waUrl = digits
          ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`
          : `https://wa.me/?text=${encodeURIComponent(msg)}`;
        window.open(waUrl, "_blank", "noopener,noreferrer");
      } else if (channel === "direct") {
        window.open(finalUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setSavingLink(false);
    }
  }

  return (
    <>
      <div className="border-b border-white/10 bg-[#111111] font-lato text-zinc-100">
        {/* Row 1: Client context + Seamless Product Switcher + Adquirir Producto CTA */}
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5500]/15 px-2.5 py-0.5 text-[11px] font-black tracking-wide text-[#FF5500] ring-1 ring-[#FF5500]/35">
              <Sparkles className="h-3 w-3" />
              DEMO #{activeSalesId}
            </span>
            <span className="max-w-[170px] truncate text-[12px] font-bold text-white">
              {clientLabel}
            </span>
            <Link
              href="/demo/setup"
              className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-bold text-zinc-300 transition-colors hover:border-[#FF5500] hover:text-white"
            >
              Cambiar cliente
            </Link>
          </div>

          {/* 4 Product Pills — switching launches a fresh onboarding on that product's initial setup */}
          <div
            data-tour="demo-product-switcher"
            className="flex flex-wrap items-center gap-1.5"
            role="navigation"
            aria-label="Cambiar de producto e iniciar nuevo onboarding con los mismos datos"
          >
            {PRODUCT_LINES.map((line) => {
              const Icon = line.Icon;
              const isActive = line.tier === currentPlan;
              const isPrimary = primaryProduct === line.tier;
              const isLoading = switchingTier === line.tier;

              return (
                <button
                  key={line.tier}
                  type="button"
                  disabled={switchingTier !== null}
                  onClick={() => handleSelectProduct(line)}
                  className={
                    isActive
                      ? "inline-flex items-center gap-1.5 rounded-lg bg-[#FF5500] px-2.5 py-1 text-[11.5px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.75)]"
                      : "inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 text-[11.5px] font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
                  }
                >
                  {isLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Icon className="h-3 w-3" />
                  )}
                  <span>
                    {line.step}. {line.label}
                  </span>
                  {isPrimary && !isActive ? (
                    <span
                      title="Producto principal de esta reunión"
                      className="h-1.5 w-1.5 rounded-full bg-[#FF5500]"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Right Actions: Live Preview + Adquirir Producto (Salesman UTM) */}
          <div className="flex items-center gap-2">
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11.5px] font-bold text-zinc-200 transition-colors hover:border-[#FF5500] hover:text-white xl:inline-flex"
            >
              <span>{previewLabel}</span>
              <ExternalLink className="h-3 w-3 text-[#FF5500]" />
            </a>

            <button
              type="button"
              data-tour="demo-acquire-utm-btn"
              onClick={() => {
                setGeneratedUrl(null);
                setLinkSavedNote(null);
                setShowAcquireModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF5500] px-3 py-1 text-[11.5px] font-black text-white shadow-[0_6px_18px_-4px_rgba(255,85,0,0.85)] transition-all hover:bg-[#FF6A1A]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Adquirir producto</span>
            </button>
          </div>
        </div>

        {/* Row 2: Product Config → NFC Cards → Operations + Guided Tour + Live Simulator */}
        <div className="border-t border-white/10 bg-[#18181B]">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
              <span className="mr-1 hidden text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 lg:inline">
                Flujo:
              </span>
              {flowSteps.map((step) => {
                const Icon = step.Icon;
                return (
                  <Link
                    key={step.num}
                    href={step.href}
                    className={
                      step.active
                        ? "inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 font-bold text-white ring-1 ring-[#FF5500]/50"
                        : "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium text-zinc-400 transition-colors hover:bg-white/5 hover:text-white"
                    }
                  >
                    <Icon
                      className={
                        step.active
                          ? "h-3 w-3 text-[#FF5500]"
                          : "h-3 w-3 text-zinc-500"
                      }
                    />
                    <span>
                      {step.num}. {step.label}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {simFeedback ? (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/30">
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span className="max-w-[260px] truncate">{simFeedback}</span>
                </span>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  saveDemoTourState({ active: true, stepIndex: 0 });
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-zinc-200 transition-colors hover:border-[#FF5500] hover:text-white"
              >
                <PlayCircle className="h-3 w-3 text-[#FF5500]" />
                <span>Guía paso a paso</span>
              </button>

              <button
                type="button"
                data-tour="demo-simulate-btn"
                onClick={handleLiveSimulate}
                disabled={simulating}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5500]/20 px-2.5 py-1 text-[11px] font-bold text-[#FF8547] ring-1 ring-[#FF5500]/40 transition-colors hover:bg-[#FF5500] hover:text-white disabled:opacity-50"
              >
                {simulating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Zap className="h-3 w-3" />
                )}
                <span>
                  {currentPlan === "omni"
                    ? "Simular venta Omni en vivo"
                    : "Simular toque NFC + Lead"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: "Adquirir producto" — Automatic Verified Sales Rep UTM Link */}
      {showAcquireModal ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs font-lato"
          onClick={() => setShowAcquireModal(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white text-[#111111] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#111111] px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5500] text-white">
                  <BadgeCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-[16px] font-black">
                    Adquiere tu {activeProductInfo.label}
                  </h2>
                  <p className="text-[12px] text-zinc-400">
                    Enlace de activación personalizado para {clientLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAcquireModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              {/* Verified Sales Rep Badge (zero manual input) */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[13px] font-black text-white">
                    {extractInitials(activeRepName)}
                  </div>
                  <div>
                    <p className="text-[14px] font-black text-[#111111]">
                      {activeRepName}
                    </p>
                    <p className="font-mono text-[11.5px] text-slate-500">
                      {activeRepEmail}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5F0] px-3 py-1 font-mono text-[12px] font-black text-[#FF5500] ring-1 ring-[#FFD6C2]">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Asesor #{activeSalesId}
                </span>
              </div>

              {/* Live UTM URL Box */}
              <div>
                <label className="mb-1 block text-[11.5px] font-bold text-slate-600">
                  Enlace personalizado para empezar
                </label>
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 font-mono text-[11.5px] leading-relaxed text-slate-700 break-all">
                  {generatedUrl ?? buildPreviewUtmUrl()}
                </div>
              </div>

              {linkSavedNote ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{linkSavedNote}</span>
                </div>
              ) : null}

              {/* Action Buttons */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={savingLink}
                  onClick={() => registerAndUseSalesLink("whatsapp")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-[13.5px] font-black text-white shadow-xs transition-all hover:bg-[#1FB858] disabled:opacity-60"
                >
                  {savingLink ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageCircle className="h-4 w-4" />
                  )}
                  <span>Enviar por WhatsApp</span>
                </button>

                <button
                  type="button"
                  disabled={savingLink}
                  onClick={() => registerAndUseSalesLink("copy")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-4 py-3 text-[13.5px] font-black text-white shadow-[0_10px_24px_-8px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>¡Liga copiada!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copiar liga UTM</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                disabled={savingLink}
                onClick={() => registerAndUseSalesLink("direct")}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[13px] font-bold text-[#111111] transition-colors hover:border-[#111111] hover:bg-slate-50 disabled:opacity-60"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#FF5500]" />
                <span>Abrir página de compra en nueva pestaña</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
