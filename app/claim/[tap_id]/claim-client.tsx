"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { FlowMode } from "@/lib/types/database";
import { ChadsLogo } from "@/components/chads-logo";

export interface ClaimPageData {
  isDemo: boolean;
  tapId: string;
  chadsPid: string;
  brandName: string;
  brandColor: string;
  brandLogoUrl: string | null;
  storeName: string;
  storeCity: string | null;
  tagCode: string;
  staffName: string | null;
  flowMode: FlowMode;
  isVerifiedTap: boolean;
  incentiveTitle: string;
  incentiveCode: string;
  claimCode: string | null;
  destinationUrl: string;
  whatsappBridgeUrl: string | null;
}

function getContrastingTextColor(hex: string): "#000000" | "#FFFFFF" {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#FFFFFF";
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62
    ? "#000000"
    : "#FFFFFF";
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(255, 107, 0, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function ClaimClient({ data }: { data: ClaimPageData }) {
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [copied, setCopied] = useState(false);

  const accent = /^#[0-9A-Fa-f]{6}$/.test(data.brandColor)
    ? data.brandColor
    : "#FF5500";
  const accentFg = getContrastingTextColor(accent);
  const accentSoftBg = hexToRgba(accent, 0.1);
  const accentBorder = hexToRgba(accent, 0.35);

  const initials = data.brandName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

  async function handleUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!phone.trim() && !email.trim()) {
      setError("Ingresa tu WhatsApp o correo para desbloquear tu beneficio.");
      return;
    }

    if (data.isDemo) {
      setUnlocked(true);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/identity/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tap_id: data.tapId,
          chads_pid: data.chadsPid,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          source: "web_form",
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "No pudimos validar tus datos. Intenta de nuevo.");
        return;
      }

      setUnlocked(true);
    } catch {
      setError("Error de conexión. Verifica tu señal e intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(data.incentiveCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-5 py-8">
        {/* Top brand bar */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {data.brandLogoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.brandLogoUrl}
                alt={data.brandName}
                className="h-9 w-9 rounded-lg border border-polaris-border bg-white object-contain p-1 shadow-polaris"
              />
            ) : (
              <div
                className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-bold shadow-sm"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                {initials || "CH"}
              </div>
            )}
            <div>
              <p className="text-sm font-semibold tracking-tight text-polaris-ink">
                {data.brandName}
              </p>
              <p className="text-xs text-polaris-muted">
                {data.storeName}
                {data.storeCity ? ` · ${data.storeCity}` : ""}
              </p>
            </div>
          </div>

          {data.isVerifiedTap ? (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: accentSoftBg,
                borderColor: accentBorder,
                color: accent,
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              NFC Verificado
            </span>
          ) : (
            <span className="shrink-0 rounded-full border border-polaris-border bg-white px-2.5 py-1 font-mono text-[11px] text-polaris-muted">
              {data.tagCode}
            </span>
          )}
        </header>

        {/* Main Checkout-style Light Card */}
        <section className="my-8 rounded-2xl border border-polaris-border bg-white p-6 shadow-polaris">
          {data.isDemo ? (
            <div className="mb-4 rounded-lg border border-polaris-infoBorder bg-polaris-infoBg px-3 py-2 text-[11px] font-medium text-polaris-infoInk">
              Vista previa local (/claim/demo) — sin escritura en base de datos
            </div>
          ) : null}

          <div className="mb-5 space-y-2">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
              style={{ color: accent }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Beneficio exclusivo en tienda
            </div>
            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-polaris-ink">
              {data.incentiveTitle}
            </h1>
            <p className="text-sm leading-relaxed text-polaris-muted">
              Activa tu cupón en menos de 10 segundos y úsalo cuando compres en
              nuestra tienda online.
            </p>
          </div>

          {unlocked ? (
            <div className="space-y-4">
              <div
                className="rounded-xl border p-4 text-center"
                style={{
                  backgroundColor: accentSoftBg,
                  borderColor: accentBorder,
                }}
              >
                <p className="text-[11px] font-medium uppercase tracking-widest text-polaris-muted">
                  Tu código promocional
                </p>
                <p
                  className="mt-1.5 font-mono text-3xl font-bold tracking-wider"
                  style={{ color: accent }}
                >
                  {data.incentiveCode}
                </p>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-polaris-border bg-white px-3 py-1.5 text-xs font-medium text-polaris-ink shadow-sm transition-colors hover:bg-polaris-canvas"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-polaris-successInk" />
                      Código copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-polaris-muted" />
                      Copiar código
                    </>
                  )}
                </button>
              </div>

              <a
                href={data.destinationUrl}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
                style={{ backgroundColor: accent, color: accentFg }}
              >
                Ir a la tienda online
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          ) : (
            <div className="space-y-5">
              {data.flowMode === "incentive_whatsapp" && data.whatsappBridgeUrl ? (
                <div className="space-y-2.5">
                  <a
                    href={data.whatsappBridgeUrl}
                    onClick={() => setUnlocked(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
                    style={{ backgroundColor: accent, color: accentFg }}
                  >
                    <MessageCircle className="h-4 w-4" />
                    Recibir cupón por WhatsApp
                  </a>
                  {data.claimCode ? (
                    <p className="text-center font-mono text-[11px] text-polaris-subtle">
                      Código de verificación: {data.claimCode}
                    </p>
                  ) : null}

                  <div className="relative py-1">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-polaris-border" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-white px-3 text-[11px] text-polaris-subtle">
                        o desbloquéalo aquí
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              <form onSubmit={handleUnlock} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="claim-phone"
                    className="mb-1 block text-xs font-medium text-polaris-ink"
                  >
                    WhatsApp (10 dígitos)
                  </label>
                  <input
                    id="claim-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="55 1234 5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-polaris-borderStrong bg-white px-3.5 py-2.5 text-sm text-polaris-ink placeholder:text-polaris-subtle focus:border-polaris-ink focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="claim-email"
                    className="mb-1 block text-xs font-medium text-polaris-ink"
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="claim-email"
                    type="email"
                    autoComplete="email"
                    placeholder="tu@correo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-polaris-borderStrong bg-white px-3.5 py-2.5 text-sm text-polaris-ink placeholder:text-polaris-subtle focus:border-polaris-ink focus:outline-none"
                  />
                </div>

                {error ? (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className={
                    data.flowMode === "incentive_whatsapp" && data.whatsappBridgeUrl
                      ? "flex w-full items-center justify-center rounded-xl border border-polaris-borderStrong bg-white px-4 py-3 text-sm font-semibold text-polaris-ink shadow-sm transition-colors hover:bg-polaris-canvas disabled:opacity-60"
                      : "flex w-full items-center justify-center rounded-xl px-4 py-3.5 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
                  }
                  style={
                    data.flowMode === "incentive_whatsapp" && data.whatsappBridgeUrl
                      ? undefined
                      : { backgroundColor: accent, color: accentFg }
                  }
                >
                  {submitting ? "Desbloqueando..." : "Desbloquear mi beneficio"}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="flex items-center justify-between text-[11px] text-polaris-subtle">
          <span className="inline-flex items-center gap-1.5">
            <ChadsLogo variant="mark" size="xs" />
            Powered by Chads · id.chads.mx
          </span>
          {data.staffName ? <span>Atendido por {data.staffName}</span> : null}
        </footer>
      </main>
    </div>
  );
}
