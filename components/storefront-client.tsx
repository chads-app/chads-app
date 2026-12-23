"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CreditCard,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Minus,
  MonitorSmartphone,
  Nfc,
  Plus,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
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
  id: Extract<NfcCardFinish, "matte_black" | "frost_white">;
  label: string;
  swatch: string;
  surfaceClass: string;
  subClass: string;
}> = [
  {
    id: "matte_black",
    label: "Negro",
    swatch: "#111111",
    surfaceClass: "bg-[#111111] text-white border-white/10",
    subClass: "text-zinc-400",
  },
  {
    id: "frost_white",
    label: "Blanco",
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

const CFDI_USES = [
  "G03 - Gastos en general",
  "G01 - Adquisición de mercancías",
  "I04 - Equipo de cómputo y accesorios",
  "S01 - Sin efectos fiscales",
  "CP01 - Pagos",
];

const PLAN_TABS: Array<{
  id: PaidPlanKey;
  name: string;
  monthlyNote: string;
  annualNote: string;
}> = [
  { id: "solo", name: "Chad Solo", monthlyNote: "$99/mes", annualNote: "$990/año" },
  { id: "teams", name: "Chad Teams", monthlyNote: "$890/mes", annualNote: "$8,900/año" },
  { id: "omni", name: "Omni Chad", monthlyNote: "$2,490/mes", annualNote: "$24,900/año" },
];

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

async function compressLogoPreview(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxW = 240;
  const maxH = 90;
  const scale = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return canvas.toDataURL("image/png");
}

export function StorefrontClient() {
  const router = useRouter();
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Active plan & billing cycle
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanKey>("solo");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly"
  );

  // Card customization: Black or White + Logo + Backup QR + Optional engraving
  const [selectedFinish, setSelectedFinish] = useState<
    "matte_black" | "frost_white"
  >("matte_black");
  const [companyLogoPreview, setCompanyLogoPreview] = useState<string>("");
  const [includeQr, setIncludeQr] = useState(true);
  const [wantsCustomization, setWantsCustomization] = useState(false);
  const [printedName, setPrintedName] = useState("");

  // Unlimited quantities across all plans
  const [soloCards, setSoloCards] = useState(1);
  const [soloKeychains, setSoloKeychains] = useState(0);

  const [teamsBaseType, setTeamsBaseType] = useState<"card" | "keychain">("card");
  const [teamsExtraCards, setTeamsExtraCards] = useState(0);
  const [teamsExtraKeychains, setTeamsExtraKeychains] = useState(0);

  const [omniCards, setOmniCards] = useState(5);
  const [omniTotems, setOmniTotems] = useState(2);
  const [omniKeychains, setOmniKeychains] = useState(3);

  // Contact & Shipping
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [street, setStreet] = useState("");
  const [streetNumber, setStreetNumber] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("NL");
  const [postalCode, setPostalCode] = useState("");

  // Optional Invoice (Factura)
  const [needsInvoice, setNeedsInvoice] = useState(false);
  const [sameInvoiceAddress, setSameInvoiceAddress] = useState(true);
  const [invoiceRfc, setInvoiceRfc] = useState("");
  const [invoiceLegalName, setInvoiceLegalName] = useState("");
  const [invoiceCfdiUse, setInvoiceCfdiUse] = useState(CFDI_USES[0]);
  const [invoiceStreet, setInvoiceStreet] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDistrict, setInvoiceDistrict] = useState("");
  const [invoiceCity, setInvoiceCity] = useState("");
  const [invoiceState, setInvoiceState] = useState("NL");
  const [invoiceZip, setInvoiceZip] = useState("");

  // Shipping Quotes (white-label Estafeta: Metropolitano / Terrestre / Express)
  const [rates, setRates] = useState<EnviaRateOption[]>([]);
  const [selectedRateIdx, setSelectedRateIdx] = useState<number>(0);
  const [quotingRates, setQuotingRates] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);

  // Checkout Submit
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Salesman UTM attribution
  const [salesAttribution, setSalesAttribution] = useState<{
    salesId?: string;
    salesRepName?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    refLinkId?: string;
  }>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = (params.get("plan") ?? params.get("tier") ?? "").toLowerCase();
    if (planParam === "solo" || planParam === "teams" || planParam === "omni") {
      setSelectedPlan(planParam);
    }

    const billingParam = (params.get("billing") ?? "").toLowerCase();
    if (billingParam === "annual" || billingParam === "anual") {
      setBillingCycle("annual");
    }

    const companyParam = params.get("company")?.trim();
    if (companyParam) {
      setPrintedName((prev) => prev || companyParam);
      setInvoiceLegalName((prev) => prev || companyParam);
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
        if (stored) setSalesAttribution(JSON.parse(stored));
      } catch {
        // ignore
      }
    }
  }, []);

  // Reset shipping quotes when hardware changes
  useEffect(() => {
    setRates([]);
    setSelectedRateIdx(0);
    setRateError(null);
  }, [
    selectedPlan,
    soloCards,
    soloKeychains,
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
      pushSku("CHADS-SOLO-CARD", soloCards);
      pushSku("CHADS-SOLO-KEYCHAIN", soloKeychains);
      if (billingCycle === "annual") pushSku("CHADS-ANNUAL-SOLO", 1);
      if (wantsCustomization) pushSku("CHADS-CUSTOM-SOLO", 1);
    } else if (selectedPlan === "teams") {
      pushSku(
        teamsBaseType === "keychain"
          ? "CHADS-TEAMS-10-KEYCHAIN"
          : "CHADS-TEAMS-10",
        1
      );
      pushSku("CHADS-TEAMS-EXTRA-CARD", teamsExtraCards);
      pushSku("CHADS-TEAMS-EXTRA-KEYCHAIN", teamsExtraKeychains);
      if (billingCycle === "annual") pushSku("CHADS-ANNUAL-TEAMS", 1);
      if (wantsCustomization) pushSku("CHADS-CUSTOM-TEAMS", 1);
    } else {
      pushSku(
        billingCycle === "annual" ? "CHADS-ANNUAL-OMNI" : "CHADS-OMNI-LICENSE",
        1
      );
      pushSku("CHADS-OMNI-CARD", omniCards);
      pushSku("CHADS-OMNI-TOTEM", omniTotems);
      pushSku("CHADS-OMNI-KEYCHAIN", omniKeychains);
      if (wantsCustomization) pushSku("CHADS-CUSTOM-OMNI", 1);
    }

    return list;
  }, [
    selectedPlan,
    billingCycle,
    soloCards,
    soloKeychains,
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

  async function handleLogoSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressLogoPreview(file);
      setCompanyLogoPreview(dataUrl);
    } catch {
      setCheckoutError("No se pudo leer el logo. Prueba con PNG o JPG.");
    }
  }

  async function handleQuoteShipping() {
    setRateError(null);
    const cleanZip = postalCode.replace(/\D/g, "").slice(0, 5);
    if (cleanZip.length !== 5) {
      setRateError("Ingresa un Código Postal válido de 5 dígitos.");
      return;
    }

    if (totalPhysicalDevices === 0) {
      setRateError("Agrega al menos 1 tarjeta o llavero para cotizar envío.");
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

    if (totalPhysicalDevices === 0) {
      setCheckoutError("Agrega al menos 1 tarjeta o llavero a tu pedido.");
      return;
    }

    if (wantsCustomization && !companyLogoPreview && printedName.trim().length < 2) {
      setCheckoutError(
        "Sube el logo de tu empresa o ingresa el nombre que aparecerá en la tarjeta."
      );
      return;
    }

    if (needsInvoice) {
      if (invoiceRfc.trim().length < 12 || invoiceLegalName.trim().length < 2) {
        setCheckoutError(
          "Ingresa RFC (12 o 13 caracteres) y Razón Social para tu factura."
        );
        return;
      }
      if (
        !sameInvoiceAddress &&
        (invoiceStreet.trim().length < 3 ||
          invoiceCity.trim().length < 2 ||
          invoiceZip.replace(/\D/g, "").length !== 5)
      ) {
        setCheckoutError("Completa la dirección fiscal (calle, ciudad y CP).");
        return;
      }
    }

    if (!selectedRate) {
      setCheckoutError(
        "Haz clic en 'Cotizar' para seleccionar tu tipo de envío antes de pagar."
      );
      return;
    }

    const customLabel = wantsCustomization
      ? printedName.trim()
        ? `Personalizado: ${printedName.trim()}`
        : "Personalizado con logo"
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
          includeQr,
          hasCustomLogo: wantsCustomization && Boolean(companyLogoPreview),
          invoice: needsInvoice
            ? {
                required: true,
                sameAddress: sameInvoiceAddress,
                rfc: invoiceRfc.trim().toUpperCase(),
                legalName: invoiceLegalName.trim(),
                cfdiUse: invoiceCfdiUse,
                street: sameInvoiceAddress ? street.trim() : invoiceStreet.trim(),
                number: sameInvoiceAddress
                  ? streetNumber.trim() || "S/N"
                  : invoiceNumber.trim() || "S/N",
                district: sameInvoiceAddress
                  ? district.trim() || "Centro"
                  : invoiceDistrict.trim() || "Centro",
                city: sameInvoiceAddress ? city.trim() : invoiceCity.trim(),
                state: sameInvoiceAddress ? stateCode : invoiceState,
                postalCode: sameInvoiceAddress
                  ? postalCode.replace(/\D/g, "").slice(0, 5)
                  : invoiceZip.replace(/\D/g, "").slice(0, 5),
              }
            : { required: false },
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
        error?: string;
      };

      if (!res.ok || !data.ok || !data.checkoutUrl) {
        setCheckoutError(data.error ?? "No se pudo iniciar el pago.");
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
    <div className="min-h-screen bg-[#F4F6FA] font-lato text-[#111111]">
      {/* Compact Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="inline-flex items-center gap-2">
              <ChadsLogo variant="lockup" size="sm" />
            </Link>
            <Link
              href="/precios"
              className="hidden items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#111111] sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Planes
            </Link>
          </div>

          {/* Inline Plan Switcher right in the header row for desktop single-fold */}
          <div className="hidden items-center gap-1 rounded-xl bg-slate-100 p-1 md:inline-flex">
            {PLAN_TABS.map((tab) => {
              const active = selectedPlan === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedPlan(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition-all ${
                    active
                      ? "bg-[#FF5500] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#111111]"
                  }`}
                >
                  <span>{tab.name}</span>
                  <span
                    className={`text-[10.5px] ${
                      active ? "text-white/90" : "text-slate-400"
                    }`}
                  >
                    {billingCycle === "annual" ? tab.annualNote : tab.monthlyNote}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/register?plan=free"
              className="hidden rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 lg:inline-flex"
            >
              Chad Free ($0)
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] hover:bg-slate-50"
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        {/* Mobile Plan Switcher */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 md:hidden">
          {PLAN_TABS.map((tab) => {
            const active = selectedPlan === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedPlan(tab.id)}
                className={`rounded-xl border px-2 py-2 text-center text-xs font-bold ${
                  active
                    ? "border-[#FF5500] bg-[#FF5500] text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <div>{tab.name}</div>
                <div className="text-[10px] opacity-85">
                  {billingCycle === "annual" ? tab.annualNote : tab.monthlyNote}
                </div>
              </button>
            );
          })}
        </div>

        {/* Single-Fold 2-Column Checkout */}
        <div className="grid items-start gap-4 lg:grid-cols-12">
          {/* LEFT COLUMN (6 cols): Hardware & Personalization */}
          <div className="space-y-3.5 lg:col-span-6">
            {/* 1. Hardware Quantities (Unlimited, Zero Clutter Descriptions) */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-black text-[#111111]">
                  1. Dispositivos
                </h2>
                <span className="rounded-full bg-[#FFF5F0] px-2.5 py-0.5 text-[11px] font-bold text-[#FF5500]">
                  {totalPhysicalDevices}{" "}
                  {totalPhysicalDevices === 1 ? "unidad" : "unidades"}
                </span>
              </div>

              {selectedPlan === "solo" ? (
                <div className="space-y-2">
                  <QuantityRow
                    icon={CreditCard}
                    title="Tarjeta NFC"
                    priceText="$499 c/u"
                    value={soloCards}
                    min={0}
                    onChange={setSoloCards}
                  />
                  <QuantityRow
                    icon={KeyRound}
                    title="Llavero NFC"
                    priceText="$399 c/u"
                    value={soloKeychains}
                    min={0}
                    onChange={setSoloKeychains}
                  />
                </div>
              ) : null}

              {selectedPlan === "teams" ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTeamsBaseType("card")}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                        teamsBaseType === "card"
                          ? "border-[#FF5500] bg-[#FFF5F0]/60 text-[#111111]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <span>Pack 10 Tarjetas</span>
                      <span className="text-[#FF5500]">$2,990</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeamsBaseType("keychain")}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                        teamsBaseType === "keychain"
                          ? "border-[#FF5500] bg-[#FFF5F0]/60 text-[#111111]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <span>Pack 10 Llaveros</span>
                      <span className="text-[#FF5500]">$2,490</span>
                    </button>
                  </div>
                  <QuantityRow
                    icon={CreditCard}
                    title="Tarjetas extra"
                    priceText="$299 c/u"
                    value={teamsExtraCards}
                    min={0}
                    onChange={setTeamsExtraCards}
                  />
                  <QuantityRow
                    icon={KeyRound}
                    title="Llaveros extra"
                    priceText="$249 c/u"
                    value={teamsExtraKeychains}
                    min={0}
                    onChange={setTeamsExtraKeychains}
                  />
                </div>
              ) : null}

              {selectedPlan === "omni" ? (
                <div className="space-y-2">
                  <QuantityRow
                    icon={CreditCard}
                    title="Tarjeta NFC"
                    priceText="$249 c/u"
                    value={omniCards}
                    min={0}
                    onChange={setOmniCards}
                  />
                  <QuantityRow
                    icon={MonitorSmartphone}
                    title="Mini Tótem Mostrador"
                    priceText="$690 c/u"
                    value={omniTotems}
                    min={0}
                    onChange={setOmniTotems}
                  />
                  <QuantityRow
                    icon={KeyRound}
                    title="Llavero NFC"
                    priceText="$199 c/u"
                    value={omniKeychains}
                    min={0}
                    onChange={setOmniKeychains}
                  />
                </div>
              ) : null}
            </section>

            {/* 2. Personalization: Black/White + Logo + Backup QR */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
              <h2 className="text-sm font-black text-[#111111]">
                2. Personalización
              </h2>

              <div className="mt-3 grid items-center gap-4 sm:grid-cols-12">
                {/* Base Controls: Color + Backup QR */}
                <div className="space-y-2.5 sm:col-span-6">
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold text-slate-500">
                      Color de tarjeta
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {FINISH_OPTIONS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setSelectedFinish(f.id)}
                          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                            selectedFinish === f.id
                              ? "border-[#FF5500] bg-[#FFF5F0] text-[#111111]"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full ring-1 ring-black/20"
                            style={{ backgroundColor: f.swatch }}
                          />
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Backup QR Toggle */}
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-[#111111]">
                      <QrCode className="h-3.5 w-3.5 text-[#FF5500]" />
                      Incluir QR de respaldo
                    </span>
                    <input
                      type="checkbox"
                      checked={includeQr}
                      onChange={(e) => setIncludeQr(e.target.checked)}
                      className="h-4 w-4 accent-[#FF5500]"
                    />
                  </label>
                </div>

                {/* Live Card Preview */}
                <div className="sm:col-span-6">
                  <div
                    className={`relative overflow-hidden rounded-2xl border p-4 shadow-md transition-all ${activeFinish.surfaceClass}`}
                  >
                    <div className="flex items-center justify-between">
                      {wantsCustomization && companyLogoPreview ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={companyLogoPreview}
                          alt="Logo empresa"
                          className="h-6 max-w-[110px] object-contain"
                        />
                      ) : (
                        <ChadsLogo
                          variant="lockup"
                          size="xs"
                          tone={
                            selectedFinish === "frost_white" ? "light" : "dark"
                          }
                        />
                      )}
                      <Nfc className="h-4 w-4 opacity-75" />
                    </div>

                    <div className="mt-7 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-bold">
                          {wantsCustomization
                            ? printedName.trim() || "Tu nombre en la tarjeta"
                            : "Diseño estándar CHADS"}
                        </p>
                        <p
                          className={`mt-0.5 font-mono text-[10px] ${activeFinish.subClass}`}
                        >
                          {selectedFinish === "frost_white"
                            ? "Blanco"
                            : "Negro"}{" "}
                          · NFC
                        </p>
                      </div>

                      {includeQr ? (
                        <span
                          title="Código QR de respaldo al reverso"
                          className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[9.5px] font-bold ${
                            selectedFinish === "frost_white"
                              ? "border-slate-200 bg-slate-50 text-slate-600"
                              : "border-white/15 bg-white/10 text-white/90"
                          }`}
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              {/* Paid Customization Add-on: Logo + Name on Card */}
              <div
                className={`mt-3 rounded-xl border px-3.5 py-2.5 transition-all ${
                  wantsCustomization
                    ? "border-[#FF5500] bg-[#FFF5F0]/50"
                    : "border-slate-200 bg-[#F8FAFC]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#FF5500]" />
                    <span className="text-xs font-bold text-[#111111]">
                      Personalizar con tu logo y nombre
                    </span>
                    <span className="rounded-full bg-[#FF5500] px-2 py-0.5 text-[10.5px] font-bold text-white">
                      +{formatMxn(customizationPriceMxn)}
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wantsCustomization}
                    onClick={() => setWantsCustomization((prev) => !prev)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      wantsCustomization ? "bg-[#FF5500]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        wantsCustomization ? "translate-x-[18px]" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                {wantsCustomization ? (
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoSelect}
                        className="sr-only"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#111111] hover:border-[#FF5500]"
                        >
                          <ImageIcon className="h-3.5 w-3.5 text-[#FF5500]" />
                          {companyLogoPreview ? "Cambiar logo" : "Subir logo"}
                        </button>
                        {companyLogoPreview ? (
                          <button
                            type="button"
                            onClick={() => setCompanyLogoPreview("")}
                            className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-400 hover:text-red-600"
                            title="Quitar logo"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="sm:col-span-7">
                      <input
                        type="text"
                        maxLength={60}
                        value={printedName}
                        onChange={(e) => setPrintedName(e.target.value)}
                        placeholder="Nombre que aparecerá en la tarjeta"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#111111] focus:border-[#FF5500] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (6 cols): Compact Summary + Contact + Shipping + Optional Invoice + Pay */}
          <div className="lg:col-span-6">
            <form
              onSubmit={handleCheckoutSubmit}
              className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
            >
              {/* Compact Order Summary + Mensual / Anual Switch */}
              <div className="rounded-xl border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2">
                  <span className="text-[11px] font-bold text-slate-600">
                    {selectedPlan === "solo" && billingCycle === "monthly"
                      ? "Incluye 1er mes gratis · luego $99/mes"
                      : selectedPlan === "teams" && billingCycle === "monthly"
                        ? "Incluye 1er mes · luego $890/mes"
                        : billingCycle === "annual"
                          ? "Anualidad incluida · 2 meses gratis"
                          : "Plan mensual activo"}
                  </span>
                  <div className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-white p-0.5 text-[10.5px] font-bold">
                    <button
                      type="button"
                      onClick={() => setBillingCycle("monthly")}
                      className={`rounded-full px-2.5 py-0.5 transition-colors ${
                        billingCycle === "monthly"
                          ? "bg-[#111111] text-white"
                          : "text-slate-500 hover:text-[#111111]"
                      }`}
                    >
                      Mensual
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle("annual")}
                      className={`rounded-full px-2.5 py-0.5 transition-colors ${
                        billingCycle === "annual"
                          ? "bg-[#FF5500] text-white"
                          : "text-slate-600 hover:text-[#111111]"
                      }`}
                    >
                      Anual (2m gratis)
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  {lineItems.map((item) => (
                    <div
                      key={item.sku}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-slate-600">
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
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-slate-200/80 pt-2">
                  <span className="text-slate-500">
                    Envío:{" "}
                    <strong className="text-[#111111]">
                      {selectedRate
                        ? `${selectedRate.serviceDescription} (${formatMxn(shippingMxn)})`
                        : "Cotiza con tu CP"}
                    </strong>
                  </span>
                  <span className="text-sm font-black text-[#111111]">
                    Total {formatMxn(totalMxn)} MXN
                  </span>
                </div>
              </div>

              {/* Contact Info */}
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nombre completo *"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none sm:col-span-3"
                />
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Correo electrónico *"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none sm:col-span-2"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="WhatsApp (10 díg.) *"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Shipping Address + Quote */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Dirección de envío
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Calle *"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={streetNumber}
                    onChange={(e) => setStreetNumber(e.target.value)}
                    placeholder="Núm. ext."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Colonia"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ciudad *"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                  <select
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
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
                    className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleQuoteShipping}
                    disabled={quotingRates}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-60"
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
                  <p className="rounded-xl bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
                    {rateError}
                  </p>
                ) : null}

                {/* Clean White-Label Rates: Metropolitano / Terrestre / Express */}
                {rates.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {rates.map((r, idx) => {
                      const active = selectedRateIdx === idx;
                      return (
                        <button
                          key={`${r.serviceDescription}-${idx}`}
                          type="button"
                          onClick={() => setSelectedRateIdx(idx)}
                          className={`rounded-xl border px-3 py-2 text-left transition-all ${
                            active
                              ? "border-[#FF5500] bg-[#FFF5F0]/70 ring-1 ring-[#FF5500]/20"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-[#111111]">
                              {r.serviceDescription}
                            </span>
                            <span className="text-xs font-black text-[#FF5500]">
                              {formatMxn(r.totalPriceMxn)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] text-slate-500">
                            {r.deliveryEstimate}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* Optional Invoice Toggle (¿Requieres factura?) */}
              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2">
                <label className="flex cursor-pointer items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-[#111111]">
                    <ReceiptText className="h-3.5 w-3.5 text-[#FF5500]" />
                    ¿Requieres factura?
                  </span>
                  <input
                    type="checkbox"
                    checked={needsInvoice}
                    onChange={(e) => setNeedsInvoice(e.target.checked)}
                    className="h-4 w-4 accent-[#FF5500]"
                  />
                </label>

                {needsInvoice ? (
                  <div className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required={needsInvoice}
                        maxLength={13}
                        value={invoiceRfc}
                        onChange={(e) =>
                          setInvoiceRfc(e.target.value.toUpperCase())
                        }
                        placeholder="RFC *"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs uppercase text-[#111111] focus:border-[#FF5500] focus:outline-none"
                      />
                      <input
                        type="text"
                        required={needsInvoice}
                        value={invoiceLegalName}
                        onChange={(e) => setInvoiceLegalName(e.target.value)}
                        placeholder="Razón social *"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#111111] focus:border-[#FF5500] focus:outline-none"
                      />
                    </div>

                    <select
                      value={invoiceCfdiUse}
                      onChange={(e) => setInvoiceCfdiUse(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#111111] focus:border-[#FF5500] focus:outline-none"
                    >
                      {CFDI_USES.map((u) => (
                        <option key={u} value={u}>
                          Uso CFDI: {u}
                        </option>
                      ))}
                    </select>

                    <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-medium text-slate-600">
                      <input
                        type="checkbox"
                        checked={sameInvoiceAddress}
                        onChange={(e) =>
                          setSameInvoiceAddress(e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#FF5500]"
                      />
                      Misma dirección de envío para la factura
                    </label>

                    {!sameInvoiceAddress ? (
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          required
                          value={invoiceStreet}
                          onChange={(e) => setInvoiceStreet(e.target.value)}
                          placeholder="Calle fiscal *"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 focus:border-[#FF5500] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={invoiceNumber}
                          onChange={(e) => setInvoiceNumber(e.target.value)}
                          placeholder="Núm."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#FF5500] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={invoiceDistrict}
                          onChange={(e) => setInvoiceDistrict(e.target.value)}
                          placeholder="Colonia"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#FF5500] focus:outline-none"
                        />
                        <input
                          type="text"
                          required
                          value={invoiceCity}
                          onChange={(e) => setInvoiceCity(e.target.value)}
                          placeholder="Ciudad *"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#FF5500] focus:outline-none"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            value={invoiceState}
                            onChange={(e) => setInvoiceState(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-1.5 py-1.5 text-xs focus:border-[#FF5500] focus:outline-none"
                          >
                            {MX_STATES.map((s) => (
                              <option key={s.code} value={s.code}>
                                {s.code}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            required
                            maxLength={5}
                            value={invoiceZip}
                            onChange={(e) =>
                              setInvoiceZip(
                                e.target.value.replace(/\D/g, "").slice(0, 5)
                              )
                            }
                            placeholder="CP *"
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs focus:border-[#FF5500] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {checkoutError ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {checkoutError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Procesando pago…
                  </>
                ) : (
                  <>
                    <span>Pagar {formatMxn(totalMxn)} MXN</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF5500]" />
                Pago cifrado · IVA incluido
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
  priceText: string;
  value: number;
  min: number;
  onChange: (next: number) => void;
}

function QuantityRow({
  icon: Icon,
  title,
  priceText,
  value,
  min,
  onChange,
}: QuantityRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-[#FF5500]">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-xs font-black text-[#111111]">{title}</p>
          <p className="text-[11px] font-bold text-[#FF5500]">{priceText}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#111111] hover:border-slate-400 disabled:opacity-40"
          aria-label={`Disminuir ${title}`}
        >
          <Minus className="h-3 w-3" />
        </button>
        <input
          type="number"
          min={min}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10);
            onChange(Number.isFinite(parsed) ? Math.max(min, parsed) : min);
          }}
          className="h-7 w-12 rounded-lg border border-slate-200 bg-white text-center font-mono text-xs font-black text-[#111111] focus:border-[#FF5500] focus:outline-none"
          aria-label={`Cantidad ${title}`}
        />
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#111111] hover:border-[#FF5500] hover:text-[#FF5500]"
          aria-label={`Aumentar ${title}`}
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
