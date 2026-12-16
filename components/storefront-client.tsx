"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CreditCard,
  KeyRound,
  Loader2,
  Minus,
  MonitorSmartphone,
  Nfc,
  Plus,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import { getStoreProductBySku } from "@/lib/commerce/catalog";
import type { EnviaRateOption } from "@/lib/commerce/envia";
import type { NfcCardFinish } from "@/lib/types/database";

type PaidPlanKey = "solo" | "teams" | "omni";

interface CheckoutLineItem {
  sku: string;
  label: string;
  quantity: number;
  unitPriceMxn: number;
  tagsPerUnit: number;
}

const FINISH_OPTIONS: Array<{
  id: NfcCardFinish;
  label: string;
  swatch: string;
  surfaceClass: string;
  subClass: string;
}> = [
  {
    id: "matte_black",
    label: "Negro Mate",
    swatch: "#111111",
    surfaceClass: "bg-[#111111] text-white border-white/10",
    subClass: "text-zinc-400",
  },
  {
    id: "chads_orange",
    label: "Naranja Chads",
    swatch: "#FF5500",
    surfaceClass:
      "bg-gradient-to-br from-[#FF6B1A] to-[#E04800] text-white border-[#E04800]",
    subClass: "text-white/80",
  },
  {
    id: "frost_white",
    label: "Blanco Polar",
    swatch: "#FFFFFF",
    surfaceClass: "bg-white text-[#111111] border-slate-300",
    subClass: "text-slate-500",
  },
];

const MX_STATES = [
  { code: "NL", label: "Nuevo León" },
  { code: "CX", label: "Ciudad de México" },
  { code: "JA", label: "Jalisco" },
  { code: "EM", label: "Estado de México" },
  { code: "QE", label: "Querétaro" },
  { code: "PU", label: "Puebla" },
  { code: "YU", label: "Yucatán" },
  { code: "CO", label: "Coahuila" },
  { code: "GT", label: "Guanajuato" },
];

const PLAN_TABS: Array<{
  id: PaidPlanKey;
  name: string;
  priceNote: string;
  summary: string;
}> = [
  {
    id: "solo",
    name: "Chad Solo",
    priceNote: "$199 MXN / mes",
    summary: "1 tarjeta o llavero NFC + personalización opcional",
  },
  {
    id: "teams",
    name: "Chad Teams",
    priceNote: "$890 MXN / mes",
    summary: "Mín. 10 tarjetas o llaveros incluidos + unidades extra",
  },
  {
    id: "omni",
    name: "Omni Chad",
    priceNote: "$2,490 MXN / mes",
    summary: "Combina tarjetas, Mini Tótem y llaveros NFC",
  },
];

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function StorefrontClient() {
  const router = useRouter();

  // Active plan being configured
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanKey>("solo");

  // Shared finish + optional personalization service
  const [selectedFinish, setSelectedFinish] =
    useState<NfcCardFinish>("matte_black");
  const [wantsCustomization, setWantsCustomization] = useState(false);
  const [printedName, setPrintedName] = useState("");

  // Chad Solo state: card vs keychain
  const [soloDevice, setSoloDevice] = useState<"card" | "keychain">("card");

  // Chad Teams state: base 10 pack (card vs keychain) + unlimited extra cards/keychains
  const [teamsBaseType, setTeamsBaseType] = useState<"card" | "keychain">("card");
  const [teamsExtraCards, setTeamsExtraCards] = useState(0);
  const [teamsExtraKeychains, setTeamsExtraKeychains] = useState(0);

  // Omni Chad state: customizable mix of Cards, Mini Tótem, Keychains
  const [omniCards, setOmniCards] = useState(5);
  const [omniTotems, setOmniTotems] = useState(2);
  const [omniKeychains, setOmniKeychains] = useState(3);

  // Buyer + Shipping Form
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerCompany, setCustomerCompany] = useState("");
  const [customerRfc, setCustomerRfc] = useState("");
  const [street, setStreet] = useState("");
  const [streetNumber, setStreetNumber] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("NL");
  const [postalCode, setPostalCode] = useState("");

  // Live Envia.com Rates
  const [rates, setRates] = useState<EnviaRateOption[]>([]);
  const [selectedRateIdx, setSelectedRateIdx] = useState<number>(0);
  const [quotingRates, setQuotingRates] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);

  // Checkout Submit
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Salesman UTM attribution captured from demo/sales links
  const [salesAttribution, setSalesAttribution] = useState<{
    salesId?: string;
    salesRepName?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    refLinkId?: string;
  }>({});

  // Read initial plan + salesman UTM attribution from URL query (?plan=...&sales_id=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = (params.get("plan") ?? params.get("tier") ?? "").toLowerCase();
    if (planParam === "solo" || planParam === "teams" || planParam === "omni") {
      setSelectedPlan(planParam);
    }

    const companyParam = params.get("company")?.trim();
    if (companyParam) {
      setCustomerCompany((prev) => prev || companyParam);
      setPrintedName((prev) => prev || companyParam);
    }

    const urlSalesId = params.get("sales_id")?.trim() || undefined;
    const urlSalesName = params.get("sales_name")?.trim() || undefined;
    const urlUtmSource = params.get("utm_source")?.trim() || undefined;
    const urlUtmMedium = params.get("utm_medium")?.trim() || undefined;
    const urlUtmCampaign = params.get("utm_campaign")?.trim() || undefined;
    const urlRefLink = params.get("ref_link")?.trim() || undefined;

    if (urlSalesId || urlUtmSource || urlRefLink) {
      const next = {
        salesId: urlSalesId,
        salesRepName: urlSalesName,
        utmSource: urlUtmSource,
        utmMedium: urlUtmMedium,
        utmCampaign: urlUtmCampaign,
        refLinkId: urlRefLink,
      };
      setSalesAttribution(next);
      try {
        window.sessionStorage.setItem("chads_sales_utm", JSON.stringify(next));
      } catch {
        // ignore
      }
    } else {
      try {
        const stored = window.sessionStorage.getItem("chads_sales_utm");
        if (stored) {
          setSalesAttribution(JSON.parse(stored));
        }
      } catch {
        // ignore
      }
    }
  }, []);

  // Reset shipping quotes when configuration changes
  useEffect(() => {
    setRates([]);
    setSelectedRateIdx(0);
    setRateError(null);
  }, [
    selectedPlan,
    soloDevice,
    teamsBaseType,
    teamsExtraCards,
    teamsExtraKeychains,
    omniCards,
    omniTotems,
    omniKeychains,
  ]);

  const activeFinish =
    FINISH_OPTIONS.find((f) => f.id === selectedFinish) ?? FINISH_OPTIONS[0];

  const customizationPriceMxn =
    selectedPlan === "solo"
      ? 149
      : selectedPlan === "teams"
        ? 990
        : 1290;

  // Build authoritative checkout line items from the active plan config
  const lineItems = useMemo<CheckoutLineItem[]>(() => {
    const list: CheckoutLineItem[] = [];
    const pushSku = (sku: string, quantity: number) => {
      if (quantity <= 0) return;
      const prod = getStoreProductBySku(sku);
      if (!prod) return;
      list.push({
        sku: prod.sku,
        label: prod.name,
        quantity,
        unitPriceMxn: prod.priceMxn,
        tagsPerUnit: prod.tagsIncluded,
      });
    };

    if (selectedPlan === "solo") {
      pushSku(
        soloDevice === "keychain" ? "CHADS-SOLO-KEYCHAIN" : "CHADS-SOLO-CARD",
        1
      );
      if (wantsCustomization) {
        pushSku("CHADS-CUSTOM-SOLO", 1);
      }
    } else if (selectedPlan === "teams") {
      pushSku(
        teamsBaseType === "keychain"
          ? "CHADS-TEAMS-10-KEYCHAIN"
          : "CHADS-TEAMS-10",
        1
      );
      pushSku("CHADS-TEAMS-EXTRA-CARD", teamsExtraCards);
      pushSku("CHADS-TEAMS-EXTRA-KEYCHAIN", teamsExtraKeychains);
      if (wantsCustomization) {
        pushSku("CHADS-CUSTOM-TEAMS", 1);
      }
    } else {
      pushSku("CHADS-OMNI-LICENSE", 1);
      pushSku("CHADS-OMNI-CARD", omniCards);
      pushSku("CHADS-OMNI-TOTEM", omniTotems);
      pushSku("CHADS-OMNI-KEYCHAIN", omniKeychains);
      if (wantsCustomization) {
        pushSku("CHADS-CUSTOM-OMNI", 1);
      }
    }

    return list;
  }, [
    selectedPlan,
    soloDevice,
    teamsBaseType,
    teamsExtraCards,
    teamsExtraKeychains,
    omniCards,
    omniTotems,
    omniKeychains,
    wantsCustomization,
  ]);

  const totalPhysicalDevices = useMemo(
    () =>
      lineItems.reduce(
        (sum, item) => sum + item.tagsPerUnit * item.quantity,
        0
      ),
    [lineItems]
  );

  const subtotalMxn = useMemo(
    () =>
      lineItems.reduce(
        (sum, item) => sum + item.unitPriceMxn * item.quantity,
        0
      ),
    [lineItems]
  );

  const selectedRate = rates[selectedRateIdx] ?? null;
  const shippingMxn = selectedRate ? selectedRate.totalPriceMxn : 0;
  const totalMxn = subtotalMxn + shippingMxn;

  async function handleQuoteShipping() {
    setRateError(null);
    const cleanZip = postalCode.replace(/\D/g, "").slice(0, 5);
    if (cleanZip.length !== 5) {
      setRateError(
        "Ingresa un Código Postal de 5 dígitos para cotizar con Envia.com."
      );
      return;
    }

    if (totalPhysicalDevices === 0) {
      setRateError("Agrega al menos 1 dispositivo físico para cotizar envío.");
      return;
    }

    setQuotingRates(true);
    try {
      const res = await fetch("/api/store/shipping-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postalCode: cleanZip,
          city: city.trim() || "Monterrey",
          state: stateCode,
          items: lineItems.map((i) => ({ sku: i.sku, quantity: i.quantity })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        rates?: EnviaRateOption[];
        error?: string;
      };
      if (!res.ok || !data.rates || data.rates.length === 0) {
        setRateError(data.error ?? "No se encontraron tarifas para ese CP.");
        return;
      }
      setRates(data.rates);
      setSelectedRateIdx(0);
    } catch {
      setRateError("Error de red al cotizar envío.");
    } finally {
      setQuotingRates(false);
    }
  }

  async function handleCheckoutSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckoutError(null);

    if (selectedPlan === "omni" && totalPhysicalDevices === 0) {
      setCheckoutError(
        "Selecciona al menos 1 dispositivo (tarjeta, Mini Tótem o llavero) para tu kit Omni Chad."
      );
      return;
    }

    if (wantsCustomization && printedName.trim().length < 2) {
      setCheckoutError(
        "Ingresa el nombre o marca que deseas grabar para el servicio de personalización."
      );
      return;
    }

    if (!selectedRate) {
      setCheckoutError(
        "Haz clic en 'Cotizar envío Envia.com' para elegir tu paquetería antes de pagar."
      );
      return;
    }

    const customLabel = wantsCustomization
      ? `Personalizado: ${printedName.trim()}`
      : "Estándar CHADS";

    setSubmitting(true);
    try {
      const res = await fetch("/api/store/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          customerCompany: customerCompany.trim() || undefined,
          customerRfc: customerRfc.trim() || undefined,
          shippingAddress: {
            street: street.trim(),
            number: streetNumber.trim() || "S/N",
            district: district.trim() || "Centro",
            city: city.trim(),
            state: stateCode,
            postalCode: postalCode.replace(/\D/g, "").slice(0, 5),
          },
          shippingCarrier: selectedRate.carrier,
          shippingService: selectedRate.service,
          shippingPriceMxn: selectedRate.totalPriceMxn,
          salesId: salesAttribution.salesId,
          salesRepName: salesAttribution.salesRepName,
          utmSource: salesAttribution.utmSource,
          utmMedium: salesAttribution.utmMedium,
          utmCampaign: salesAttribution.utmCampaign,
          refLinkId: salesAttribution.refLinkId,
          items: lineItems.map((i) => ({
            sku: i.sku,
            quantity: i.quantity,
            cardFinish: selectedFinish,
            printedName: customLabel,
          })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        checkoutUrl?: string;
        orderNumber?: string;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.checkoutUrl) {
        setCheckoutError(data.error ?? "No se pudo crear tu orden de pago.");
        return;
      }

      if (data.checkoutUrl.startsWith(window.location.origin)) {
        const path = data.checkoutUrl.slice(window.location.origin.length);
        router.push(path);
      } else {
        window.location.href = data.checkoutUrl;
      }
    } catch {
      setCheckoutError("Error de conexión al procesar tu pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      {/* Minimal Header Matching chads.mx */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-5">
            <Link href="/" className="inline-flex items-center gap-2">
              <ChadsLogo variant="lockup" size="md" />
            </Link>
            <Link
              href="/#precios"
              className="hidden items-center gap-1.5 text-[13px] font-bold text-slate-500 transition-colors hover:text-[#111111] sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a planes
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/register?plan=free"
              className="hidden rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-bold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              Prefiero Chad Free ($0)
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-bold text-[#111111] hover:bg-slate-50"
            >
              Iniciar sesión
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        {/* Title + Plan Switcher */}
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-[12px] font-black uppercase tracking-[0.16em] text-[#FF5500]">
              Configurador de pedido
            </p>
            <h1 className="mt-2 text-[32px] font-black tracking-[-0.03em] text-[#111111] sm:text-[40px]">
              Configura tu plan y dispositivos CHADS
            </h1>
            <p className="mt-1.5 text-[15px] text-slate-600">
              Selecciona tu plan, ajusta cantidades y decide si deseas agregar el
              servicio de personalización con tu nombre o marca.
            </p>
            {salesAttribution.salesId ? (
              <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#FFD6C2] bg-[#FFF5F0] px-3.5 py-1 text-[12px] font-bold text-[#111111]">
                <Sparkles className="h-3.5 w-3.5 text-[#FF5500]" />
                <span>
                  Asesoría personalizada de{" "}
                  <strong className="text-[#FF5500]">
                    {salesAttribution.salesRepName || salesAttribution.salesId}
                  </strong>
                </span>
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {PLAN_TABS.map((tab) => {
              const active = selectedPlan === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedPlan(tab.id)}
                  className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? "border-[#FF5500] bg-white shadow-[0_12px_30px_-12px_rgba(255,85,0,0.28)] ring-1 ring-[#FF5500]/20"
                      : "border-slate-200 bg-white/85 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-[15px] font-black text-[#111111]">
                      {tab.name}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        active
                          ? "bg-[#FF5500] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {tab.priceNote}
                    </span>
                  </div>
                  <span className="mt-1.5 text-[12.5px] text-slate-500">
                    {tab.summary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 2-Column Configurator + Checkout Layout */}
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-12">
          {/* LEFT COLUMN: Plan-Specific Hardware & Customization Configurator */}
          <div className="space-y-6 lg:col-span-7">
            {/* STEP 1: HARDWARE SELECTION BY PLAN */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[17px] font-black text-[#111111]">
                  {selectedPlan === "solo"
                    ? "1. Elige tu formato Chad Solo"
                    : selectedPlan === "teams"
                      ? "1. Paquete base incluido (mín. 10) + extras"
                      : "1. Arma tu combinación Omni Chad"}
                </h2>
                <span className="rounded-full bg-[#FFF5F0] px-2.5 py-1 text-[11px] font-bold text-[#FF5500]">
                  {totalPhysicalDevices}{" "}
                  {totalPhysicalDevices === 1 ? "dispositivo" : "dispositivos"}
                </span>
              </div>

              {/* CHAD SOLO OPTIONS */}
              {selectedPlan === "solo" ? (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSoloDevice("card")}
                    className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                      soloDevice === "card"
                        ? "border-[#FF5500] bg-[#FFF5F0]/50 ring-1 ring-[#FF5500]/25"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                        <CreditCard className="h-5 w-5" />
                      </span>
                      <span className="text-[18px] font-black text-[#111111]">
                        $499
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="text-[15px] font-black text-[#111111]">
                        Tarjeta NFC
                      </p>
                      <p className="mt-1 text-[12.5px] text-slate-600">
                        PVC mate premium con chip NTAG215 + QR de respaldo y plan
                        Chad Solo.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSoloDevice("keychain")}
                    className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                      soloDevice === "keychain"
                        ? "border-[#FF5500] bg-[#FFF5F0]/50 ring-1 ring-[#FF5500]/25"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                        <KeyRound className="h-5 w-5" />
                      </span>
                      <span className="text-[18px] font-black text-[#111111]">
                        $399
                      </span>
                    </div>
                    <div className="mt-4">
                      <p className="text-[15px] font-black text-[#111111]">
                        Llavero NFC
                      </p>
                      <p className="mt-1 text-[12.5px] text-slate-600">
                        Resina epóxica resistente al agua con argolla metálica y
                        plan Chad Solo.
                      </p>
                    </div>
                  </button>
                </div>
              ) : null}

              {/* CHAD TEAMS OPTIONS (Min 10 included + unlimited extra) */}
              {selectedPlan === "teams" ? (
                <div className="mt-5 space-y-5">
                  <div>
                    <p className="mb-2.5 text-[12.5px] font-bold text-slate-600">
                      Elige tus 10 dispositivos incluidos (mínimo del plan):
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setTeamsBaseType("card")}
                        className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${
                          teamsBaseType === "card"
                            ? "border-[#FF5500] bg-[#FFF5F0]/50 ring-1 ring-[#FF5500]/25"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111111] text-[#FF5500]">
                            <CreditCard className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-[14px] font-black text-[#111111]">
                              10 Tarjetas NFC
                            </p>
                            <p className="text-[12px] text-slate-500">
                              Base incluida B2B
                            </p>
                          </div>
                        </div>
                        <span className="text-[15px] font-black text-[#111111]">
                          $4,490
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTeamsBaseType("keychain")}
                        className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${
                          teamsBaseType === "keychain"
                            ? "border-[#FF5500] bg-[#FFF5F0]/50 ring-1 ring-[#FF5500]/25"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111111] text-[#FF5500]">
                            <KeyRound className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-[14px] font-black text-[#111111]">
                              10 Llaveros NFC
                            </p>
                            <p className="text-[12px] text-slate-500">
                              Base incluida B2B
                            </p>
                          </div>
                        </div>
                        <span className="text-[15px] font-black text-[#111111]">
                          $3,990
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Add as many extra cards or keychains as needed */}
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                    <p className="text-[13px] font-black text-[#111111]">
                      ¿Necesitas más de 10? Agrega las unidades extra que quieras
                    </p>
                    <p className="mt-0.5 text-[12px] text-slate-500">
                      Puedes combinar tarjetas y llaveros adicionales sin límite.
                    </p>

                    <div className="mt-4 space-y-3">
                      <QuantityRow
                        icon={CreditCard}
                        title="Tarjetas NFC adicionales"
                        priceText="$349 MXN c/u"
                        value={teamsExtraCards}
                        min={0}
                        max={200}
                        onChange={setTeamsExtraCards}
                      />
                      <QuantityRow
                        icon={KeyRound}
                        title="Llaveros NFC adicionales"
                        priceText="$299 MXN c/u"
                        value={teamsExtraKeychains}
                        min={0}
                        max={200}
                        onChange={setTeamsExtraKeychains}
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {/* OMNI CHAD OPTIONS (Cards + Mini Tótem + Keychains) */}
              {selectedPlan === "omni" ? (
                <div className="mt-5 space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-3">
                    <div>
                      <p className="text-[13.5px] font-black text-[#111111]">
                        Plataforma Omni Chad (Activación Phygital)
                      </p>
                      <p className="text-[12px] text-slate-500">
                        Tiendanube/Shopify, WhatsApp Bridge, pixel y consola $ chads
                        dev
                      </p>
                    </div>
                    <span className="text-[15px] font-black text-[#111111]">
                      $2,490
                    </span>
                  </div>

                  <p className="text-[12.5px] font-bold text-slate-600">
                    Combina tus dispositivos físicos para piso de venta y mostrador:
                  </p>

                  <div className="space-y-3">
                    <QuantityRow
                      icon={CreditCard}
                      title="Tarjetas NFC · Omni Chad"
                      subtitle="Para asesores y vendedores en piso"
                      priceText="$349 MXN c/u"
                      value={omniCards}
                      min={0}
                      max={200}
                      onChange={setOmniCards}
                    />
                    <QuantityRow
                      icon={MonitorSmartphone}
                      title="Mini Tótem NFC de mostrador"
                      subtitle="Display físico NFC + QR para caja o punto de venta"
                      priceText="$890 MXN c/u"
                      value={omniTotems}
                      min={0}
                      max={100}
                      onChange={setOmniTotems}
                    />
                    <QuantityRow
                      icon={KeyRound}
                      title="Llaveros NFC · Omni Chad"
                      subtitle="Para staff móvil, eventos y entregas"
                      priceText="$299 MXN c/u"
                      value={omniKeychains}
                      min={0}
                      max={200}
                      onChange={setOmniKeychains}
                    />
                  </div>
                </div>
              ) : null}
            </section>

            {/* STEP 2: FINISH + OPTIONAL PERSONALIZATION SERVICE */}
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_8px_28px_-14px_rgba(15,23,42,0.08)]">
              <h2 className="text-[17px] font-black text-[#111111]">
                2. Acabado y servicio opcional de personalización
              </h2>

              {/* Finish selector + live mini preview */}
              <div className="mt-4 grid items-center gap-5 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <p className="mb-2 text-[12px] font-bold text-slate-600">
                    Acabado físico
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {FINISH_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSelectedFinish(f.id)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-bold transition-all ${
                          selectedFinish === f.id
                            ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                            : "border-slate-200 bg-white text-slate-600 hover:text-[#111111]"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: f.swatch }}
                        />
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Crisp Live Preview Card */}
                <div className="sm:col-span-6">
                  <div
                    className={`relative overflow-hidden rounded-2xl border p-4 shadow-md transition-all ${activeFinish.surfaceClass}`}
                  >
                    <div className="flex items-center justify-between">
                      <ChadsLogo
                        variant="lockup"
                        size="xs"
                        tone={
                          selectedFinish === "frost_white"
                            ? "light"
                            : selectedFinish === "chads_orange"
                              ? "orange"
                              : "dark"
                        }
                      />
                      <Nfc className="h-5 w-5 opacity-75" />
                    </div>
                    <div className="mt-7">
                      <p className="truncate text-[14px] font-bold">
                        {wantsCustomization && printedName.trim()
                          ? printedName.trim()
                          : "Diseño Estándar CHADS"}
                      </p>
                      <p
                        className={`mt-0.5 font-mono text-[10.5px] ${activeFinish.subClass}`}
                      >
                        {wantsCustomization
                          ? "Personalizado con grabado láser"
                          : "Acabado minimalista · NTAG215"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Personalization Add-On Service Card */}
              <div
                className={`mt-5 rounded-2xl border p-4 transition-all ${
                  wantsCustomization
                    ? "border-[#FF5500] bg-[#FFF5F0]/60"
                    : "border-slate-200 bg-[#F8FAFC]"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[14px] font-black text-[#111111]">
                          Agregar servicio de personalización
                        </p>
                        <span className="rounded-full bg-[#FF5500] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          +{formatMxn(customizationPriceMxn)} MXN
                        </span>
                      </div>
                      <p className="mt-1 text-[12.5px] text-slate-600">
                        {selectedPlan === "solo"
                          ? "Grabamos tu nombre, logotipo o marca en tu tarjeta o llavero."
                          : selectedPlan === "teams"
                            ? "Grabamos el logo de tu empresa y los nombres individuales en todo tu lote."
                            : "Aplicamos el branding de tu marca en tus tarjetas, Mini Tótems y llaveros."}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={wantsCustomization}
                    onClick={() => setWantsCustomization((prev) => !prev)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                      wantsCustomization ? "bg-[#FF5500]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                        wantsCustomization ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {wantsCustomization ? (
                  <div className="mt-4 border-t border-[#FF5500]/20 pt-4">
                    <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                      {selectedPlan === "solo"
                        ? "Nombre o marca a grabar *"
                        : "Nombre de empresa / indicaciones de personalización *"}
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={printedName}
                      onChange={(e) => setPrintedName(e.target.value)}
                      placeholder={
                        selectedPlan === "solo"
                          ? "Ej. Erik Rowe · Chads"
                          : "Ej. Café Local MX · Logo + lista de ejecutivos"
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[13px] font-medium text-[#111111] focus:border-[#FF5500] focus:outline-none"
                    />
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: LIVE ORDER SUMMARY + ENVIA.COM + ECART PAY CHECKOUT */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCheckoutSubmit}
              className="sticky top-24 space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_14px_38px_-14px_rgba(15,23,42,0.12)]"
            >
              <div>
                <h2 className="text-[17px] font-black text-[#111111]">
                  Resumen y pago en 2 clics
                </h2>
                <p className="mt-0.5 text-[12px] text-slate-500">
                  Cotiza envío con Envia.com y paga seguro con Ecart Pay.
                </p>
              </div>

              {/* Itemized breakdown */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                {lineItems.map((item) => (
                  <div
                    key={item.sku}
                    className="flex items-start justify-between gap-3 text-[13px]"
                  >
                    <span className="text-slate-700">
                      <strong className="font-bold text-[#111111]">
                        {item.quantity}×
                      </strong>{" "}
                      {item.label}
                    </span>
                    <span className="shrink-0 font-bold text-[#111111]">
                      {formatMxn(item.unitPriceMxn * item.quantity)}
                    </span>
                  </div>
                ))}

                <div className="space-y-1.5 border-t border-slate-200 pt-3 text-[13px]">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-bold text-[#111111]">
                      {formatMxn(subtotalMxn)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Envío (Envia.com)</span>
                    <span className="font-bold text-[#111111]">
                      {selectedRate
                        ? formatMxn(shippingMxn)
                        : "Cotiza con tu CP"}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-[16px] font-black text-[#111111]">
                    <span>Total MXN</span>
                    <span>{formatMxn(totalMxn)}</span>
                  </div>
                </div>
              </div>

              {/* Buyer Info */}
              <div className="space-y-3">
                <p className="text-[12px] font-black uppercase tracking-wider text-slate-500">
                  Datos de contacto
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nombre completo *"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Correo electrónico *"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="WhatsApp (10 dígitos) *"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={customerCompany}
                    onChange={(e) => setCustomerCompany(e.target.value)}
                    placeholder="Empresa (opcional)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={13}
                    value={customerRfc}
                    onChange={(e) =>
                      setCustomerRfc(e.target.value.toUpperCase())
                    }
                    placeholder="RFC CFDI 4.0 (opcional)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[12px] uppercase focus:border-[#FF5500] focus:outline-none"
                  />
                </div>
              </div>

              {/* Shipping Address + Live Envia.com Quote */}
              <div className="space-y-3">
                <p className="text-[12px] font-black uppercase tracking-wider text-slate-500">
                  Dirección de envío (México)
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Calle *"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={streetNumber}
                    onChange={(e) => setStreetNumber(e.target.value)}
                    placeholder="Núm. ext."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Colonia"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ciudad *"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <select
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-[13px] focus:border-[#FF5500] focus:outline-none"
                  >
                    {MX_STATES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={postalCode}
                    onChange={(e) =>
                      setPostalCode(e.target.value.replace(/\D/g, "").slice(0, 5))
                    }
                    placeholder="Código Postal (5 dígitos) *"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 font-mono text-[13px] focus:border-[#FF5500] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleQuoteShipping}
                    disabled={quotingRates}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-black disabled:opacity-60"
                  >
                    {quotingRates ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Truck className="h-3.5 w-3.5 text-[#FF5500]" />
                    )}
                    Cotizar envío
                  </button>
                </div>

                {rateError ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] font-bold text-red-700">
                    {rateError}
                  </p>
                ) : null}

                {rates.length > 0 ? (
                  <div className="space-y-2">
                    {rates.map((r, idx) => (
                      <label
                        key={`${r.carrier}-${r.service}-${idx}`}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-[12.5px] transition-all ${
                          selectedRateIdx === idx
                            ? "border-[#FF5500] bg-[#FFF5F0]/60"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="envia-rate"
                            checked={selectedRateIdx === idx}
                            onChange={() => setSelectedRateIdx(idx)}
                            className="accent-[#FF5500]"
                          />
                          <span className="font-bold text-[#111111]">
                            {r.carrier} · {r.serviceDescription}
                          </span>
                        </span>
                        <span className="font-black text-[#111111]">
                          {formatMxn(r.totalPriceMxn)}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : null}
              </div>

              {checkoutError ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-[12px] font-bold text-red-700">
                  {checkoutError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 py-3.5 text-[14px] font-bold text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Conectando con Ecart Pay...
                  </>
                ) : (
                  <>
                    <span>Pagar {formatMxn(totalMxn)} MXN con Ecart Pay</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11.5px] font-bold text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF5500]" />
                Pago cifrado · IVA incluido · Factura CFDI 4.0
              </p>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}

interface QuantityRowProps {
  icon: typeof CreditCard;
  title: string;
  subtitle?: string;
  priceText: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}

function QuantityRow({
  icon: Icon,
  title,
  subtitle,
  priceText,
  value,
  min,
  max,
  onChange,
}: QuantityRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-[#FF5500]">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[13.5px] font-black text-[#111111]">{title}</p>
          {subtitle ? (
            <p className="text-[11.5px] text-slate-500">{subtitle}</p>
          ) : null}
          <p className="text-[11.5px] font-bold text-[#FF5500]">{priceText}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] text-[#111111] hover:border-slate-400 disabled:opacity-40"
          aria-label={`Disminuir ${title}`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-8 text-center font-mono text-[14px] font-black text-[#111111]">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#F8FAFC] text-[#111111] hover:border-[#FF5500] hover:text-[#FF5500] disabled:opacity-40"
          aria-label={`Aumentar ${title}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
