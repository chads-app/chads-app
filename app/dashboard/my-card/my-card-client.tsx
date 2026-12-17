"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  Nfc,
  QrCode,
  Save,
  ShieldCheck,
  Smartphone,
  Sparkles,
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
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nfcUrl = card ? `https://${idDomain}/t/${card.tagCode}` : null;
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

  async function handleCopy() {
    if (!nfcUrl) return;
    try {
      await navigator.clipboard.writeText(nfcUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  async function handleActivateCard() {
    setError(null);
    setMessage(null);
    setActivating(true);

    try {
      const res = await fetch("/api/solo/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          profile_id: profileId ?? undefined,
          destination_url: profileUrl,
          label_name: labelName.trim() || org.name,
          device_type: deviceType,
          card_finish: cardFinish,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        tag?: {
          id: string;
          tag_code: string;
          destination_url: string;
          staff_name: string | null;
          device_type?: NfcDeviceType;
          card_finish?: NfcCardFinish;
          is_active: boolean;
        };
      };

      if (!res.ok || !payload.tag) {
        setError(payload.error ?? "No se pudo activar tu dispositivo NFC.");
        return;
      }

      setCard({
        tagId: payload.tag.id,
        tagCode: payload.tag.tag_code,
        labelName: payload.tag.staff_name ?? org.name,
        destinationUrl: payload.tag.destination_url,
        deviceType: payload.tag.device_type ?? deviceType,
        cardFinish: payload.tag.card_finish ?? cardFinish,
        isActive: payload.tag.is_active,
        tapsCount: 0,
      });
      setCustomUrl(payload.tag.destination_url);
      setIsActive(payload.tag.is_active);
      setMessage(
        "¡Dispositivo NFC activado! Ya puedes grabar esta URL en tu tarjeta, llavero o sticker."
      );
    } catch {
      setError("Error de red al activar el dispositivo.");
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
      headerTitle="Tarjetas NFC"
      headerMeta={card ? `${idDomain}/t/${card.tagCode}` : "Dispositivo personal"}
      headerStatus={card ? (isActive ? "Activa" : "Pausada") : "Pendiente"}
    >
      <div className="space-y-4">
        {/* Row 1: Clean Eyebrow + H1 + 2 Right Buttons */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-slate-400">
              Tarjetas NFC ·{" "}
              {card ? `${idDomain}/t/${card.tagCode}` : "Dispositivo personal"}
            </p>
            <h1 className="mt-0.5 text-[26px] font-black tracking-[-0.025em] text-[#111111]">
              Tarjetas NFC
            </h1>
          </div>

          {unlocked && card && nfcUrl ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copiada
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    Copiar URL
                  </>
                )}
              </button>

              <a
                href={nfcUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
              >
                Probar toque
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : null}
        </div>

        {unlocked && card && nfcUrl ? (
          <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#FF5500] bg-white px-4 py-3.5 ring-1 ring-[#FF5500]/15">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#FF5500]">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isActive ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                Estado del chip
              </p>
              <p className="mt-1.5 text-[20px] font-bold leading-none text-[#111111]">
                {isActive ? "Activa" : "Pausada"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
                <span className="h-2 w-2 rounded-full bg-[#111111]" />
                Código NFC
              </p>
              <p className="mt-1.5 truncate font-mono text-[16px] font-bold leading-none text-[#111111]">
                {card.tagCode}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-left transition-colors hover:border-slate-300"
            >
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
                <QrCode className="h-3.5 w-3.5 text-slate-400" />
                QR de respaldo
              </p>
              <p className="mt-1.5 text-[15px] font-bold text-[#111111]">
                Ver código →
              </p>
            </button>

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-left transition-colors hover:border-slate-300"
            >
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
                <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                Grabado NFC
              </p>
              <p className="mt-1.5 text-[15px] font-bold text-[#111111]">
                Ver guía →
              </p>
            </button>
          </section>
        ) : null}

        {!unlocked ? (
          <div className="rounded-2xl border border-polaris-border bg-white p-8 text-center shadow-polaris">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-polaris-canvas text-polaris-muted ring-1 ring-polaris-border">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-polaris-ink">
              Activa tu tarjeta o llavero NFC con Chad Solo
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-polaris-muted">
              Tu plan actual (Chad Free) incluye tu perfil digital compartible.
              Actualiza a Chad Solo para vincular 1 tarjeta, llavero o sticker
              NFC físico y desbloquear tu Mini CRM de seguimiento.
            </p>
            <Link
              href="/dashboard/plans"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-chads-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-chads-accentHover"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ver plan Chad Solo
            </Link>
          </div>
        ) : !card ? (
          <div className="rounded-2xl border border-polaris-border bg-white p-8 text-center shadow-polaris">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-chads-accent/10 text-chads-accent">
              <Nfc className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-polaris-ink">
              Activa tu dispositivo NFC personal
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-polaris-muted">
              Elige el formato de tu dispositivo físico y genera el enlace único
              para grabarlo en tu chip NFC apuntando directo a{" "}
              <span className="font-mono text-polaris-ink">
                {idDomain}/u/{profileHandle}
              </span>
              .
            </p>

            {/* Quick device picker before activation */}
            <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-2">
              {(
                [
                  { id: "card", label: "Tarjeta NFC", Icon: CreditCard },
                  { id: "keychain", label: "Llavero NFC", Icon: KeyRound },
                  { id: "sticker", label: "Sticker NFC", Icon: Sticker },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDeviceType(id)}
                  className={
                    deviceType === id
                      ? "flex flex-col items-center gap-1.5 rounded-xl border-2 border-chads-accent bg-polaris-canvas p-3 text-xs font-semibold text-polaris-ink"
                      : "flex flex-col items-center gap-1.5 rounded-xl border border-polaris-border bg-white p-3 text-xs text-polaris-muted hover:bg-polaris-canvas"
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            {error ? (
              <p className="mx-auto mt-3 max-w-md rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              onClick={handleActivateCard}
              disabled={activating}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-chads-accent px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-chads-accentHover disabled:opacity-60"
            >
              <Nfc className="h-4 w-4" />
              {activating
                ? "Activando dispositivo..."
                : "Activar mi dispositivo NFC"}
            </button>
          </div>
        ) : (
          <>
            {/* Activity KPIs Strip */}
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-polaris-border bg-white p-4 shadow-polaris">
                <p className="text-xs font-medium text-polaris-muted">
                  Escaneos totales
                </p>
                <p className="mt-1 text-2xl font-semibold text-polaris-ink">
                  {card.tapsCount}
                </p>
                <p className="mt-0.5 text-[11px] text-polaris-subtle">
                  Lecturas acumuladas en tu chip
                </p>
              </div>
              <div className="rounded-xl border border-polaris-border bg-white p-4 shadow-polaris">
                <p className="text-xs font-medium text-polaris-muted">
                  Últimos 7 días
                </p>
                <p className="mt-1 text-2xl font-semibold text-polaris-ink">
                  {tapsLast7d}
                </p>
                <p className="mt-0.5 text-[11px] text-polaris-subtle">
                  Interacciones recientes
                </p>
              </div>
              <div className="rounded-xl border border-polaris-border bg-white p-4 shadow-polaris">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-polaris-muted">Hoy</p>
                  <span
                    className={
                      isActive
                        ? "inline-flex items-center gap-1 rounded-full bg-polaris-successBg px-2 py-0.5 text-[10px] font-semibold text-polaris-successInk"
                        : "inline-flex items-center gap-1 rounded-full bg-polaris-canvas px-2 py-0.5 text-[10px] font-semibold text-polaris-muted"
                    }
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isActive ? "bg-emerald-500" : "bg-zinc-400"
                      }`}
                    />
                    {isActive ? "Chip activo" : "Pausado"}
                  </span>
                </div>
                <p className="mt-1 text-2xl font-semibold text-polaris-ink">
                  {tapsToday}
                </p>
                <p className="mt-0.5 text-[11px] text-polaris-subtle">
                  Toques registrados hoy
                </p>
              </div>
            </section>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Visual CHADS NFC Hardware Preview */}
              <div className="space-y-4 lg:col-span-5">
                <div
                  data-tour="solo-card-visual"
                  className="rounded-xl border border-polaris-border bg-white p-5 shadow-polaris"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-xs font-semibold text-polaris-ink">
                      Vista previa física
                    </span>
                    <span className="rounded-full bg-polaris-canvas px-2.5 py-0.5 font-mono text-[11px] text-polaris-muted">
                      {card.tagCode}
                    </span>
                  </div>

                  {deviceType === "card" ? (
                    <div
                      className={`relative overflow-hidden rounded-2xl border p-6 shadow-lg transition-all ${finish.surfaceClass}`}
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
                          className={`h-6 w-6 ${
                            cardFinish === "frost_white"
                              ? "text-polaris-muted"
                              : "text-white/75"
                          }`}
                        />
                      </div>

                      <div className="mt-10">
                        <p className="text-base font-semibold tracking-tight">
                          {labelName || org.name}
                        </p>
                        <p className={`mt-0.5 font-mono text-xs ${finish.subtextClass}`}>
                          {card.tagCode}
                        </p>
                      </div>

                      <div
                        className={`mt-6 flex items-center justify-between border-t pt-4 text-xs ${finish.dividerClass}`}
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
                    <div className="flex flex-col items-center py-4">
                      {/* Metallic Keyring */}
                      <div className="h-9 w-9 rounded-full border-4 border-zinc-400 bg-transparent shadow-inner" />
                      <div className="-mt-1.5 h-3.5 w-2.5 rounded-sm bg-zinc-400" />
                      {/* Circular Keyfob */}
                      <div
                        className={`-mt-1 flex h-44 w-44 flex-col items-center justify-center rounded-full border-2 p-4 text-center shadow-xl transition-all ${finish.surfaceClass}`}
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
                        <p className="mt-2.5 line-clamp-1 text-xs font-semibold">
                          {labelName || org.name}
                        </p>
                        <p className={`mt-0.5 font-mono text-[10px] ${finish.subtextClass}`}>
                          {card.tagCode}
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1 text-[10px]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? "bg-emerald-400" : "bg-zinc-400"
                            }`}
                          />
                          {isActive ? "Llavero activo" : "Pausado"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center py-6">
                      {/* Round NFC Phone Sticker */}
                      <div
                        className={`flex h-40 w-40 flex-col items-center justify-center rounded-full border-2 border-dashed p-4 text-center shadow-lg transition-all ${finish.surfaceClass}`}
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
                  <div className="mt-4 flex items-center justify-between border-t border-polaris-border pt-3">
                    <span className="text-[11px] font-medium text-polaris-muted">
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
                                ? "scale-110 ring-2 ring-chads-accent ring-offset-2"
                                : "border-polaris-borderStrong opacity-80 hover:opacity-100"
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

                {/* NFC Write URL Box */}
                {nfcUrl ? (
                  <div className="rounded-xl border border-polaris-border bg-white p-4 shadow-polaris">
                    <p className="text-xs font-semibold text-polaris-ink">
                      URL permanente de tu chip NFC
                    </p>
                    <p className="mt-1 break-all rounded-lg bg-polaris-canvas px-2.5 py-2 font-mono text-xs text-polaris-ink">
                      {nfcUrl}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-polaris-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-black"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copiada
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copiar URL NFC
                          </>
                        )}
                      </button>
                      <a
                        href={nfcUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-polaris-border px-3 py-1.5 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
                      >
                        Probar toque
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Configuration Form */}
              <form
                onSubmit={handleSaveCard}
                className="rounded-xl border border-polaris-border bg-white p-5 shadow-polaris lg:col-span-7"
              >
                <h2 className="mb-4 text-sm font-semibold text-polaris-ink">
                  Configuración de tu dispositivo
                </h2>

                {message ? (
                  <div className="mb-4 rounded-lg border border-emerald-200 bg-polaris-successBg px-3 py-2 text-xs font-medium text-polaris-successInk">
                    {message}
                  </div>
                ) : null}
                {error ? (
                  <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {error}
                  </div>
                ) : null}

                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-polaris-ink">
                        Nombre impreso / etiqueta
                      </label>
                      <input
                        type="text"
                        value={labelName}
                        onChange={(e) => setLabelName(e.target.value)}
                        className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-polaris-ink">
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
                                ? "rounded-lg border-2 border-chads-accent bg-polaris-canvas px-2 py-2 text-xs font-semibold text-polaris-ink"
                                : "rounded-lg border border-polaris-border bg-white px-2 py-2 text-xs text-polaris-muted hover:bg-polaris-canvas"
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
                    <label className="mb-1.5 block text-xs font-medium text-polaris-ink">
                      Modo de escaneo (qué pasa al acercar el celular)
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setTargetMode("profile")}
                        className={
                          targetMode === "profile"
                            ? "rounded-xl border-2 border-chads-accent bg-polaris-canvas px-3.5 py-3 text-left"
                            : "rounded-xl border border-polaris-border bg-white px-3.5 py-3 text-left hover:bg-polaris-canvas"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                          <Smartphone className="h-3.5 w-3.5 text-chads-accent" />
                          Mi Perfil Digital Chads
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-polaris-muted">
                          /u/{profileHandle} (captura leads)
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTargetMode("vcard")}
                        className={
                          targetMode === "vcard"
                            ? "rounded-xl border-2 border-chads-accent bg-polaris-canvas px-3.5 py-3 text-left"
                            : "rounded-xl border border-polaris-border bg-white px-3.5 py-3 text-left hover:bg-polaris-canvas"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                          <UserPlus className="h-3.5 w-3.5 text-chads-accent" />
                          Contacto directo (.vcf)
                        </div>
                        <p className="mt-0.5 text-[11px] text-polaris-muted">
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
                            ? "rounded-xl border-2 border-chads-accent bg-polaris-canvas px-3.5 py-3 text-left"
                            : "rounded-xl border border-polaris-border bg-white px-3.5 py-3 text-left hover:bg-polaris-canvas"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                          <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                          WhatsApp Directo
                        </div>
                        <p className="mt-0.5 text-[11px] text-polaris-muted">
                          Abre chat inmediato contigo
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTargetMode("custom")}
                        className={
                          targetMode === "custom"
                            ? "rounded-xl border-2 border-chads-accent bg-polaris-canvas px-3.5 py-3 text-left"
                            : "rounded-xl border border-polaris-border bg-white px-3.5 py-3 text-left hover:bg-polaris-canvas"
                        }
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                          <Link2 className="h-3.5 w-3.5 text-polaris-muted" />
                          Enlace personalizado
                        </div>
                        <p className="mt-0.5 text-[11px] text-polaris-muted">
                          Instagram, Calendly, Catálogo…
                        </p>
                      </button>
                    </div>
                  </div>

                  {targetMode === "whatsapp" ? (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-polaris-ink">
                        Número de WhatsApp (con código de país)
                      </label>
                      <input
                        type="tel"
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="+52 55 1234 5678"
                        className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 font-mono text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                    </div>
                  ) : null}

                  {targetMode === "custom" ? (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-polaris-ink">
                        URL destino personalizada
                      </label>
                      <input
                        type="url"
                        required
                        value={customUrl}
                        onChange={(e) => setCustomUrl(e.target.value)}
                        placeholder="https://instagram.com/tu-marca"
                        className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 font-mono text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                    </div>
                  ) : null}

                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-polaris-border bg-polaris-canvas px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-polaris-ink">
                        Dispositivo activo (acepta lecturas NFC)
                      </p>
                      <p className="text-[11px] text-polaris-muted">
                        Si pierdes tu tarjeta o llavero, apágalo aquí al
                        instante.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 accent-chads-accent"
                    />
                  </label>

                  <div className="flex items-center justify-between pt-2">
                    <Link
                      href="/dashboard/crm"
                      className="text-xs font-medium text-chads-accent hover:underline"
                    >
                      Ir a mi Mini CRM →
                    </Link>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                    >
                      <Save className="h-4 w-4" />
                      {saving ? "Guardando..." : "Guardar configuración"}
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* 7-Day Activity Chart & Recent Taps History */}
            <div className="grid gap-6 lg:grid-cols-12">
              <section className="rounded-xl border border-polaris-border bg-white p-5 shadow-polaris lg:col-span-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-polaris-ink">
                      Actividad últimos 7 días
                    </h2>
                    <p className="text-[11px] text-polaris-muted">
                      Escaneos diarios de tu dispositivo NFC
                    </p>
                  </div>
                  <Activity className="h-4 w-4 text-chads-accent" />
                </div>

                <div className="mt-6 flex h-36 items-end gap-2">
                  {dailyBuckets.map((bucket) => {
                    const heightPct = Math.max(
                      8,
                      Math.round((bucket.count / maxBucket) * 100)
                    );
                    return (
                      <div
                        key={bucket.dateKey}
                        className="flex flex-1 flex-col items-center gap-1.5"
                      >
                        <span className="font-mono text-[10px] font-medium text-polaris-muted">
                          {bucket.count > 0 ? bucket.count : ""}
                        </span>
                        <div className="flex h-24 w-full items-end rounded-md bg-polaris-canvas p-1">
                          <div
                            className="w-full rounded-sm transition-all"
                            style={{
                              height: `${bucket.count === 0 ? 6 : heightPct}%`,
                              backgroundColor:
                                bucket.count > 0 ? "#FF5500" : "#E2E8F0",
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-polaris-muted">
                          {bucket.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-xl border border-polaris-border bg-white shadow-polaris lg:col-span-7">
                <div className="flex items-center justify-between border-b border-polaris-border px-5 py-3.5">
                  <div>
                    <h2 className="text-sm font-semibold text-polaris-ink">
                      Lecturas recientes de tu chip
                    </h2>
                    <p className="text-[11px] text-polaris-muted">
                      Últimos 15 escaneos registrados en tiempo real
                    </p>
                  </div>
                  <span className="rounded-full bg-polaris-canvas px-2.5 py-0.5 font-mono text-[11px] text-polaris-muted">
                    {recentTaps.length} eventos
                  </span>
                </div>

                {recentTaps.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-polaris-muted">
                    Aún no hay lecturas registradas. Prueba acercar tu celular o
                    hacer clic en &ldquo;Probar toque&rdquo;.
                  </div>
                ) : (
                  <div className="divide-y divide-polaris-border">
                    {recentTaps.map((tap) => (
                      <div
                        key={tap.id}
                        className="flex items-center justify-between px-5 py-2.5 text-xs hover:bg-polaris-surfaceHover"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-polaris-canvas text-polaris-ink">
                            <Smartphone className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="font-medium text-polaris-ink">
                              {formatOsLabel(tap.deviceOs)}
                            </p>
                            <p className="text-[11px] text-polaris-muted">
                              {formatTapTime(tap.createdAt)}
                            </p>
                          </div>
                        </div>

                        {tap.isVerified ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-successInk">
                            <ShieldCheck className="h-3 w-3" />
                            Chip verificado
                          </span>
                        ) : (
                          <span className="rounded-full bg-polaris-canvas px-2.5 py-0.5 text-[11px] text-polaris-muted">
                            Escaneo NFC / QR
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>

      {/* Backup QR Modal */}
      {showQrModal && nfcUrl && card ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  QR de respaldo de tu chip NFC
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  Úsalo cuando un celular no tenga NFC activo — cuenta igual en
                  tus estadísticas.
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
              url={nfcUrl}
              handle={card.tagCode.toLowerCase()}
              accentColor={org.brandColor}
            />
          </div>
        </div>
      ) : null}

      {/* NFC Encoding Guide Modal */}
      {showGuideModal && nfcUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <h2 className="text-sm font-semibold text-polaris-ink">
                Cómo grabar tu tarjeta o llavero NFC (1 minuto)
              </h2>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="space-y-3 text-xs leading-relaxed text-polaris-muted">
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-chads-accent text-[11px] font-bold text-white">
                  1
                </span>
                <span>
                  Descarga gratis{" "}
                  <strong className="text-polaris-ink">NFC Tools</strong> en
                  iPhone (App Store) o Android (Google Play).
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-chads-accent text-[11px] font-bold text-white">
                  2
                </span>
                <span>
                  Copia tu URL permanente de Chads:
                  <span className="mt-1 block break-all rounded-md bg-polaris-canvas px-2.5 py-1.5 font-mono text-[11px] text-polaris-ink">
                    {nfcUrl}
                  </span>
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-chads-accent text-[11px] font-bold text-white">
                  3
                </span>
                <span>
                  Abre <strong className="text-polaris-ink">Escribir → Añadir registro → URL / URI</strong>,
                  pega la URL y toca{" "}
                  <strong className="text-polaris-ink">Escribir</strong>{" "}
                  acercando tu tarjeta o llavero al lector NFC de tu teléfono.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">
                  ✓
                </span>
                <span>
                  ¡Listo! Nunca tendrás que volver a grabarlo: cualquier cambio
                  de modo o enlace desde Chads se refleja al instante.
                </span>
              </li>
            </ol>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-polaris-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-black"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    URL copiada
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar URL
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="rounded-lg border border-polaris-border px-3.5 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PolarisShell>
  );
}
