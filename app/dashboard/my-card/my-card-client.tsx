"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  CreditCard,
  ExternalLink,
  KeyRound,
  Link2,
  MessageCircle,
  Nfc,
  QrCode,
  Save,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sticker,
  UserPlus,
  X,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import { ChadsLogo } from "@/components/chads-logo";
import { ProfileQrCard } from "@/components/profile-qr-card";
import type { PlanTier } from "@/lib/plans/entitlements";
import type { NfcCardFinish, NfcDeviceType } from "@/lib/types/database";

export interface SoloCardData {
  tagId: string;
  tagCode: string;
  labelName: string;
  destinationUrl: string;
  deviceType: NfcDeviceType;
  cardFinish: NfcCardFinish;
  isActive: boolean;
  tapsCount: number;
}

export interface SoloTapLogItem {
  id: string;
  deviceOs: string;
  isVerified: boolean;
  createdAt: string;
}

export interface SoloDailyBucket {
  dateKey: string;
  label: string;
  count: number;
}

interface MyCardClientProps {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
  };
  userEmail: string | null;
  mode: "live" | "demo";
  idDomain: string;
  unlocked: boolean;
  profileId: string | null;
  profileHandle: string;
  profileWhatsapp: string | null;
  initialCard: SoloCardData | null;
  recentTaps: SoloTapLogItem[];
  dailyBuckets: SoloDailyBucket[];
  tapsToday: number;
  tapsLast7d: number;
}

type TapTargetMode = "profile" | "vcard" | "whatsapp" | "custom";

function detectTargetMode(
  url: string | undefined,
  handle: string
): TapTargetMode {
  if (!url) return "profile";
  if (url.includes(`/api/profiles/${handle}/vcard`)) return "vcard";
  if (url.includes("wa.me/") || url.includes("whatsapp.com")) return "whatsapp";
  if (url.includes(`/u/${handle}`)) return "profile";
  return "custom";
}

function formatOsLabel(os: string): string {
  switch (os.toLowerCase()) {
    case "ios":
      return "iPhone (iOS)";
    case "android":
      return "Android";
    case "macos":
      return "macOS";
    case "windows":
      return "Windows";
    default:
      return "Web / Otro";
  }
}

function formatTapTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const FINISH_STYLES: Record<
  NfcCardFinish,
  {
    label: string;
    swatch: string;
    surfaceClass: string;
    subtextClass: string;
    dividerClass: string;
    logoTone: "dark" | "light";
  }
> = {
  matte_black: {
    label: "Negro Mate",
    swatch: "#141416",
    surfaceClass: "border-[#26262B] bg-[#141416] text-white",
    subtextClass: "text-zinc-400",
    dividerClass: "border-[#26262B]",
    logoTone: "dark",
  },
  chads_orange: {
    label: "Naranja Chads",
    swatch: "#FF5500",
    surfaceClass:
      "border-[#E55E00] bg-gradient-to-br from-[#FF7A1A] to-[#D95200] text-white",
    subtextClass: "text-white/80",
    dividerClass: "border-white/20",
    logoTone: "dark",
  },
  frost_white: {
    label: "Blanco Polar",
    swatch: "#FFFFFF",
    surfaceClass: "border-polaris-borderStrong bg-white text-polaris-ink",
    subtextClass: "text-polaris-muted",
    dividerClass: "border-polaris-border",
    logoTone: "light",
  },
};

export function MyCardClient({
  org,
  userEmail,
  mode,
  idDomain,
  unlocked,
  profileId,
  profileHandle,
  profileWhatsapp,
  initialCard,
  recentTaps,
  dailyBuckets,
  tapsToday,
  tapsLast7d,
}: MyCardClientProps) {
  const [card, setCard] = useState<SoloCardData | null>(initialCard);
  const [labelName, setLabelName] = useState(
    initialCard?.labelName ?? org.name
  );
  const [deviceType, setDeviceType] = useState<NfcDeviceType>(
    initialCard?.deviceType ?? "card"
  );
  const [cardFinish, setCardFinish] = useState<NfcCardFinish>(
    initialCard?.cardFinish ?? "matte_black"
  );

  const profileUrl = `https://${idDomain}/u/${profileHandle}?src=nfc`;
  const vcardUrl = `https://${idDomain}/api/profiles/${profileHandle}/vcard`;
  const defaultWaDigits = (profileWhatsapp ?? "").replace(/\D/g, "");
  const defaultWaUrl = defaultWaDigits
    ? `https://wa.me/${defaultWaDigits}`
    : "";

  const [targetMode, setTargetMode] = useState<TapTargetMode>(() =>
    detectTargetMode(initialCard?.destinationUrl, profileHandle)
  );
  const [whatsappNumber, setWhatsappNumber] = useState(() => {
    if (initialCard?.destinationUrl.includes("wa.me/")) {
      const m = initialCard.destinationUrl.match(/wa\.me\/(\d+)/);
      return m ? `+${m[1]}` : profileWhatsapp ?? "";
    }
    return profileWhatsapp ?? "";
  });
  const [customUrl, setCustomUrl] = useState(
    initialCard?.destinationUrl ?? profileUrl
  );
  const [isActive, setIsActive] = useState(initialCard?.isActive ?? true);

  const [activating, setActivating] = useState(false);
  const [claimCodeInput, setClaimCodeInput] = useState("");
  const [claimPinInput, setClaimPinInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finish = FINISH_STYLES[cardFinish];
  const maxBucket = Math.max(1, ...dailyBuckets.map((b) => b.count));

  function computeDestinationUrl(): string | null {
    if (targetMode === "profile") return profileUrl;
    if (targetMode === "vcard") return vcardUrl;
    if (targetMode === "whatsapp") {
      const digits = whatsappNumber.replace(/\D/g, "");
      if (digits.length < 8) return null;
      return `https://wa.me/${digits}`;
    }
    return customUrl.trim() || null;
  }

  async function handleClaimOfficialCard(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setActivating(true);

    try {
      const res = await fetch("/api/nfc/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          tag_code: claimCodeInput.trim().toUpperCase(),
          activation_pin: claimPinInput.trim().toUpperCase(),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        card?: {
          id: string;
          tagCode: string;
          labelName: string;
          destinationUrl: string;
          deviceType: NfcDeviceType;
          cardFinish: NfcCardFinish;
          isActive: boolean;
          totalTaps: number;
        };
      };

      if (!res.ok || !payload.card) {
        setError(
          payload.error ??
            "No se pudo activar tu tarjeta Chads. Verifica el código y PIN."
        );
        return;
      }

      setCard({
        tagId: payload.card.id,
        tagCode: payload.card.tagCode,
        labelName: payload.card.labelName,
        destinationUrl: payload.card.destinationUrl,
        deviceType: payload.card.deviceType,
        cardFinish: payload.card.cardFinish,
        isActive: payload.card.isActive,
        tapsCount: payload.card.totalTaps,
      });
      setDeviceType(payload.card.deviceType);
      setCardFinish(payload.card.cardFinish);
      setLabelName(payload.card.labelName);
      setCustomUrl(payload.card.destinationUrl);
      setIsActive(payload.card.isActive);
      setMessage(
        "¡Tarjeta Chads oficial activada y vinculada! Ya puedes personalizar su destino."
      );
    } catch {
      setError("Error de red al activar tu tarjeta Chads.");
    } finally {
      setActivating(false);
    }
  }

  async function handleSaveCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!card) return;
    setError(null);
    setMessage(null);

    const nextDestination = computeDestinationUrl();
    if (!nextDestination) {
      setError(
        targetMode === "whatsapp"
          ? "Ingresa un número de WhatsApp válido con código de país (ej. +525512345678)."
          : "Ingresa una URL destino válida."
      );
      return;
    }

    if (mode === "demo") {
      setCard({
        ...card,
        labelName: labelName.trim() || org.name,
        destinationUrl: nextDestination,
        deviceType,
        cardFinish,
        isActive,
      });
      setMessage("Configuración actualizada en modo demo.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/tags/${card.tagId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staff_name: labelName.trim() || org.name,
          destination_url: nextDestination,
          device_type: deviceType,
          card_finish: cardFinish,
          is_active: isActive,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "No se pudieron guardar los cambios.");
        return;
      }
      setCard({
        ...card,
        labelName: labelName.trim() || org.name,
        destinationUrl: nextDestination,
        deviceType,
        cardFinish,
        isActive,
      });
      setMessage(
        "Cambios aplicados en tu chip NFC al instante (sin regrabar el dispositivo)."
      );
    } catch {
      setError("Error de red al guardar los cambios.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PolarisShell
      activeNav="my-card"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Mis Tarjetas"
      headerMeta={card ? `Serial ${card.tagCode}` : "Tarjeta oficial Chads"}
      headerStatus={card ? (isActive ? "Activa" : "Pausada") : "Sin vincular"}
    >
      <div className="space-y-3">
        {/* Single Compact Header Bar — Everything fits in 1 fold */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-black tracking-[-0.025em] text-[#111111]">
              Mis Tarjetas
            </h1>
            {card ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3 py-1 text-[11.5px] text-slate-500">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#111111]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isActive ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {isActive ? "Activa" : "Pausada"}
                </span>
                <span className="text-slate-300">·</span>
                <span className="font-mono font-bold text-[#111111]">
                  {card.tagCode}
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  <strong className="font-bold text-[#111111]">
                    {card.tapsCount}
                  </strong>{" "}
                  escaneos
                </span>
              </span>
            ) : null}
          </div>

          {card ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowActivityModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <Activity className="h-3.5 w-3.5 text-[#FF5500]" />
                Actividad ({tapsLast7d})
              </button>

              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#111111] transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <QrCode className="h-3.5 w-3.5 text-slate-500" />
                QR
              </button>

              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
              >
                Ver destino
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <Link
              href="/store"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Pedir tarjeta Chads
            </Link>
          )}
        </div>

        {!card ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF5F0] text-[#FF5500]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-[#111111]">
                  Activa tu tarjeta física oficial Chads
                </h2>
                <p className="text-xs text-slate-500">
                  Ingresa el serial y el PIN de 6 dígitos que vienen en el
                  empaque de tu tarjeta Chads.
                </p>
              </div>
            </div>

            <form onSubmit={handleClaimOfficialCard} className="mt-5 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    Código de tarjeta
                  </label>
                  <input
                    type="text"
                    value={claimCodeInput}
                    onChange={(e) =>
                      setClaimCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="Ej. SOLO-A1B2C3"
                    required
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-xs font-bold uppercase text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    PIN de activación (6 dígitos)
                  </label>
                  <input
                    type="text"
                    value={claimPinInput}
                    onChange={(e) =>
                      setClaimPinInput(e.target.value.toUpperCase())
                    }
                    placeholder="Ej. K7P9M2"
                    maxLength={10}
                    required
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-widest text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  disabled={activating}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-5 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] hover:bg-[#C2410C] disabled:opacity-60"
                >
                  <Nfc className="h-4 w-4" />
                  {activating ? "Activando..." : "Activar mi tarjeta Chads"}
                </button>

                <Link
                  href="/store"
                  className="text-xs font-bold text-slate-500 hover:text-[#FF5500]"
                >
                  ¿No tienes tarjeta? Pídela aquí →
                </Link>
              </div>
            </form>
          </div>
        ) : (
          <div className="grid items-stretch gap-4 lg:grid-cols-12">
            {/* LEFT: Physical Preview + Compact 3-Metric Strip */}
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] lg:col-span-5">
              <div data-tour="solo-card-visual">
                <div className="mb-3.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#111111]">
                    Vista previa física
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    Oficial · {card.tagCode}
                  </span>
                </div>

                {deviceType === "card" ? (
                  <div
                    className={`relative overflow-hidden rounded-2xl border p-5 shadow-lg transition-all ${finish.surfaceClass}`}
                  >
                    <div className="flex items-center justify-between">
                      <ChadsLogo
                        variant="lockup"
                        size="sm"
                        tone={
                          cardFinish === "frost_white"
                            ? "light"
                            : cardFinish === "chads_orange"
                              ? "orange"
                              : "dark"
                        }
                      />
                      <Nfc
                        className={`h-5 w-5 ${
                          cardFinish === "frost_white"
                            ? "text-polaris-muted"
                            : "text-white/75"
                        }`}
                      />
                    </div>

                    <div className="mt-8">
                      <p className="text-base font-semibold tracking-tight">
                        {labelName || org.name}
                      </p>
                      <p className={`mt-0.5 font-mono text-xs ${finish.subtextClass}`}>
                        {card.tagCode}
                      </p>
                    </div>

                    <div
                      className={`mt-5 flex items-center justify-between border-t pt-3.5 text-xs ${finish.dividerClass}`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isActive ? "bg-emerald-400" : "bg-zinc-400"
                          }`}
                        />
                        {isActive ? "Activa" : "Pausada"}
                      </span>
                      <span className={`font-mono ${finish.subtextClass}`}>
                        {card.tapsCount} escaneos
                      </span>
                    </div>
                  </div>
                ) : deviceType === "keychain" ? (
                  <div className="flex flex-col items-center py-2">
                    <div className="h-8 w-8 rounded-full border-4 border-zinc-400 bg-transparent shadow-inner" />
                    <div className="-mt-1.5 h-3 w-2.5 rounded-sm bg-zinc-400" />
                    <div
                      className={`-mt-1 flex h-40 w-40 flex-col items-center justify-center rounded-full border-2 p-4 text-center shadow-xl transition-all ${finish.surfaceClass}`}
                    >
                      <ChadsLogo
                        variant="mark"
                        size="md"
                        tone={
                          cardFinish === "frost_white"
                            ? "light"
                            : cardFinish === "chads_orange"
                              ? "orange"
                              : "dark"
                        }
                      />
                      <p className="mt-2 line-clamp-1 text-xs font-semibold">
                        {labelName || org.name}
                      </p>
                      <p className={`mt-0.5 font-mono text-[10px] ${finish.subtextClass}`}>
                        {card.tagCode}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center py-3">
                    <div
                      className={`flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 border-dashed p-4 text-center shadow-lg transition-all ${finish.surfaceClass}`}
                    >
                      <ChadsLogo
                        variant="mark"
                        size="md"
                        tone={
                          cardFinish === "frost_white"
                            ? "light"
                            : cardFinish === "chads_orange"
                              ? "orange"
                              : "dark"
                        }
                      />
                      <p className="mt-2 line-clamp-1 text-xs font-semibold">
                        {labelName || org.name}
                      </p>
                      <p className={`mt-0.5 text-[10px] ${finish.subtextClass}`}>
                        Sticker NFC
                      </p>
                    </div>
                  </div>
                )}

                {/* Quick Finish Selector */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Acabado físico
                  </span>
                  <div className="flex items-center gap-2">
                    {(Object.keys(FINISH_STYLES) as NfcCardFinish[]).map(
                      (fKey) => (
                        <button
                          key={fKey}
                          type="button"
                          onClick={() => setCardFinish(fKey)}
                          title={FINISH_STYLES[fKey].label}
                          className={`h-6 w-6 rounded-full border transition-transform ${
                            cardFinish === fKey
                              ? "scale-110 ring-2 ring-[#FF5500] ring-offset-2"
                              : "border-slate-300 opacity-80 hover:opacity-100"
                          }`}
                          style={{
                            backgroundColor: FINISH_STYLES[fKey].swatch,
                          }}
                        />
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Compact 3-Metric Strip + Ver actividad popup trigger */}
              <div className="mt-4 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                <div className="grid grid-cols-3 divide-x divide-slate-200 text-center">
                  <div>
                    <p className="text-[10.5px] font-medium text-slate-400">
                      Totales
                    </p>
                    <p className="mt-0.5 text-base font-black text-[#111111]">
                      {card.tapsCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-medium text-slate-400">
                      7 días
                    </p>
                    <p className="mt-0.5 text-base font-black text-[#111111]">
                      {tapsLast7d}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-medium text-slate-400">
                      Hoy
                    </p>
                    <p className="mt-0.5 text-base font-black text-[#FF5500]">
                      {tapsToday}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowActivityModal(true)}
                  className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white py-1.5 text-[11px] font-bold text-[#111111] transition-colors hover:border-[#FF5500] hover:text-[#FF5500]"
                >
                  Ver gráfica y lecturas recientes →
                </button>
              </div>
            </div>

            {/* RIGHT: Compact Configuration Form */}
            <form
              onSubmit={handleSaveCard}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] lg:col-span-7"
            >
              <div>
                <h2 className="mb-3 text-sm font-black text-[#111111]">
                  Configuración de tu dispositivo
                </h2>

                {message ? (
                  <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    {message}
                  </div>
                ) : null}
                {error ? (
                  <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </div>
                ) : null}

                <div className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Nombre impreso / etiqueta
                      </label>
                      <input
                        type="text"
                        value={labelName}
                        onChange={(e) => setLabelName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Formato físico
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: "card", label: "Tarjeta" },
                            { id: "keychain", label: "Llavero" },
                            { id: "sticker", label: "Sticker" },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setDeviceType(item.id)}
                            className={
                              deviceType === item.id
                                ? "rounded-xl border-2 border-[#FF5500] bg-[#FFF5F0] px-2 py-2 text-xs font-bold text-[#111111]"
                                : "rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-500 hover:bg-slate-50"
                            }
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* CHADS Direct Mode Presets */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-slate-500">
                      Modo de escaneo (qué pasa al acercar el celular)
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setTargetMode("profile")}
                        className={
                          targetMode === "profile"
                            ? "rounded-xl border-2 border-[#FF5500] bg-[#FFF5F0]/60 px-3 py-2.5 text-left"
                            : "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                          <Smartphone className="h-3.5 w-3.5 text-[#FF5500]" />
                          Mi Perfil Digital Chads
                        </div>
                        <p className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                          /u/{profileHandle} (captura leads)
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTargetMode("vcard")}
                        className={
                          targetMode === "vcard"
                            ? "rounded-xl border-2 border-[#FF5500] bg-[#FFF5F0]/60 px-3 py-2.5 text-left"
                            : "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                          <UserPlus className="h-3.5 w-3.5 text-[#FF5500]" />
                          Contacto directo (.vcf)
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-500">
                          Descarga tu contacto en 1 toque
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTargetMode("whatsapp");
                          if (!whatsappNumber && defaultWaUrl) {
                            setWhatsappNumber(profileWhatsapp ?? "");
                          }
                        }}
                        className={
                          targetMode === "whatsapp"
                            ? "rounded-xl border-2 border-[#FF5500] bg-[#FFF5F0]/60 px-3 py-2.5 text-left"
                            : "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                          WhatsApp Directo
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-500">
                          Abre chat inmediato contigo
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTargetMode("custom")}
                        className={
                          targetMode === "custom"
                            ? "rounded-xl border-2 border-[#FF5500] bg-[#FFF5F0]/60 px-3 py-2.5 text-left"
                            : "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#111111]">
                          <Link2 className="h-3.5 w-3.5 text-slate-400" />
                          Enlace personalizado
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-slate-500">
                          Instagram, Calendly, Catálogo…
                        </p>
                      </button>
                    </div>
                  </div>

                  {targetMode === "whatsapp" ? (
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        Número de WhatsApp (con código de país)
                      </label>
                      <input
                        type="tel"
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+52 55 1234 5678"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {targetMode === "custom" ? (
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-500">
                        URL destino personalizada
                      </label>
                      <input
                        type="url"
                        required
                        value={customUrl}
                        onChange={(e) => setCustomUrl(e.target.value)}
                        placeholder="https://instagram.com/tu-marca"
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>
                  ) : null}

                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-[#111111]">
                        Dispositivo activo (acepta lecturas NFC)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Si pierdes tu tarjeta, apágala aquí al instante.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-[#FF5500]"
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <Link
                  href="/dashboard/crm"
                  className="text-xs font-bold text-[#FF5500] hover:underline"
                >
                  Ir a Contactos →
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.65)] hover:bg-[#C2410C] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Guardando..." : "Guardar configuración"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Activity & Recent Taps Popup Modal */}
      {showActivityModal && card ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowActivityModal(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-black text-[#111111]">
                  Actividad de tu tarjeta ({card.tagCode})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Escaneos últimos 7 días y lecturas recientes en tiempo real.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowActivityModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5">
              {/* 7-Day Bar Chart */}
              <div>
                <div className="flex h-32 items-end gap-2">
                  {dailyBuckets.map((bucket) => {
                    const heightPct = Math.max(
                      8,
                      Math.round((bucket.count / maxBucket) * 100)
                    );
                    return (
                      <div
                        key={bucket.dateKey}
                        className="flex flex-1 flex-col items-center gap-1"
                      >
                        <span className="font-mono text-[10px] font-bold text-slate-500">
                          {bucket.count > 0 ? bucket.count : ""}
                        </span>
                        <div className="flex h-20 w-full items-end rounded-md bg-slate-100 p-1">
                          <div
                            className="w-full rounded-sm transition-all"
                            style={{
                              height: `${bucket.count === 0 ? 6 : heightPct}%`,
                              backgroundColor:
                                bucket.count > 0 ? "#FF5500" : "#CBD5E1",
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-slate-500">
                          {bucket.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Taps List */}
              <div className="border-t border-slate-100 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-[#111111]">
                    Lecturas recientes
                  </p>
                  <span className="font-mono text-[11px] text-slate-400">
                    {recentTaps.length} eventos
                  </span>
                </div>

                {recentTaps.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
                    Aún no hay lecturas registradas. Acerca tu celular a la
                    tarjeta para ver el primer evento.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                    {recentTaps.map((tap) => (
                      <div
                        key={tap.id}
                        className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-[#111111]">
                            <Smartphone className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="font-bold text-[#111111]">
                              {formatOsLabel(tap.deviceOs)}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatTapTime(tap.createdAt)}
                            </p>
                          </div>
                        </div>

                        {tap.isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            <ShieldCheck className="h-3 w-3" />
                            Verificado
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-500">
                            Escaneo NFC
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Backup QR Modal (encodes public profile URL, never raw chip /t/ URL) */}
      {showQrModal && card ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  QR de respaldo ({card.tagCode})
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  Compártelo cuando un celular no tenga NFC activo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProfileQrCard
              url={profileUrl}
              handle={profileHandle}
              accentColor={org.brandColor}
            />
          </div>
        </div>
      ) : null}
    </PolarisShell>
  );
}
