"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Palette,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  Webhook,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import type { PlanTier } from "@/lib/plans/entitlements";
import type { EcommercePlatform } from "@/lib/types/database";

export interface OrgSettingsData {
  mode: "live" | "demo";
  userEmail: string | null;
  appDomain: string;
  idDomain: string;
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    webhookSecret: string;
    attributionWindowDays: number;
    commissionRate: number;
    brandColor: string;
    brandLogoUrl: string | null;
    whatsappDefaultNumber: string | null;
  };
}

function getContrastingTextColor(hex: string): "#000000" | "#FFFFFF" {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#FFFFFF";
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6
    ? "#000000"
    : "#FFFFFF";
}

export function SettingsClient({
  initialData,
}: {
  initialData: OrgSettingsData;
}) {
  const [name, setName] = useState(initialData.org.name);
  const [windowDays, setWindowDays] = useState(
    String(initialData.org.attributionWindowDays)
  );
  const [commissionPct, setCommissionPct] = useState(
    String(Math.round(initialData.org.commissionRate * 10000) / 100)
  );
  const [whatsappDefault, setWhatsappDefault] = useState(
    initialData.org.whatsappDefaultNumber ?? ""
  );
  const [brandColor, setBrandColor] = useState(initialData.org.brandColor);
  const [brandLogoUrl, setBrandLogoUrl] = useState(
    initialData.org.brandLogoUrl ?? ""
  );

  const [webhookSecret, setWebhookSecret] = useState(
    initialData.org.webhookSecret
  );
  const [showSecret, setShowSecret] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [testPlatform, setTestPlatform] =
    useState<EcommercePlatform>("shopify");
  const [testEmail, setTestEmail] = useState("cliente.prueba@chads.mx");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    httpStatus: number;
    body: unknown;
  } | null>(null);

  const safeColor = /^#[0-9A-Fa-f]{6}$/.test(brandColor)
    ? brandColor
    : "#FF5500";
  const accentFg = getContrastingTextColor(safeColor);
  const webhookUrl = `https://${initialData.appDomain}/api/webhooks/orders?org=${initialData.org.slug}`;
  const whatsappWebhookUrl = `https://${initialData.appDomain}/api/webhooks/whatsapp`;

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(
        () => setCopiedId((curr) => (curr === id ? null : curr)),
        2000
      );
    } catch {
      // Clipboard API unavailable
    }
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveError(null);
    setSaveMessage(null);

    const parsedDays = Number.parseInt(windowDays, 10);
    const parsedPct = Number.parseFloat(commissionPct);

    if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 90) {
      setSaveError("La ventana de atribución debe estar entre 1 y 90 días.");
      return;
    }

    if (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100) {
      setSaveError("La comisión debe estar entre 0% y 100%.");
      return;
    }

    if (initialData.mode === "demo") {
      setSaveMessage("Cambios aplicados en vista previa local (Modo Demo).");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/org/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: initialData.org.id,
          name: name.trim(),
          attribution_window_days: parsedDays,
          commission_rate: parsedPct / 100,
          brand_color: safeColor,
          brand_logo_url: brandLogoUrl.trim() || null,
          whatsapp_default_number: whatsappDefault.trim() || null,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setSaveError(payload.error ?? "No se pudieron guardar los cambios.");
        return;
      }

      setSaveMessage("Configuración y branding guardados correctamente.");
    } catch {
      setSaveError("Error de red al guardar la configuración.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRotateSecret() {
    if (
      !window.confirm(
        "¿Rotar el webhook_secret? Deberás actualizar el nuevo secreto en Shopify / Tiendanube."
      )
    ) {
      return;
    }

    setSaveError(null);
    setSaveMessage(null);

    if (initialData.mode === "demo") {
      setWebhookSecret(`demo_rotated_${Date.now()}`);
      setShowSecret(true);
      setSaveMessage("Secreto rotado en modo demo.");
      return;
    }

    setRotating(true);
    try {
      const response = await fetch("/api/org/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: initialData.org.id,
          rotate_webhook_secret: true,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        org?: { webhook_secret: string };
      };

      if (!response.ok || !payload.org) {
        setSaveError(payload.error ?? "No se pudo rotar el secreto.");
        return;
      }

      setWebhookSecret(payload.org.webhook_secret);
      setShowSecret(true);
      setSaveMessage("Nuevo webhook_secret generado. Actualízalo en tu tienda.");
    } catch {
      setSaveError("Error de red al rotar el secreto.");
    } finally {
      setRotating(false);
    }
  }

  async function handleTestWebhook() {
    setTesting(true);
    setTestResult(null);

    if (initialData.mode === "demo") {
      setTestResult({
        ok: true,
        httpStatus: 200,
        body: {
          ok: true,
          attributed: false,
          reason: "Modo demo: firma HMAC válida verificada.",
        },
      });
      setTesting(false);
      return;
    }

    try {
      const response = await fetch("/api/org/test-webhook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: initialData.org.id,
          platform: testPlatform,
          customer_email: testEmail.trim() || undefined,
          order_total: 1299,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        http_status?: number;
        webhook_response?: unknown;
      };

      setTestResult({
        ok: Boolean(payload.ok),
        httpStatus: payload.http_status ?? response.status,
        body: payload.webhook_response ?? payload,
      });
    } catch {
      setTestResult({
        ok: false,
        httpStatus: 0,
        body: { error: "Error de red al probar el webhook." },
      });
    } finally {
      setTesting(false);
    }
  }

  const initials =
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "CH";

  return (
    <PolarisShell
      activeNav="settings"
      orgId={initialData.org.id}
      orgName={name || initialData.org.name}
      orgSlug={initialData.org.slug}
      planTier={initialData.org.planTier}
      userEmail={initialData.userEmail}
      mode={initialData.mode}
      headerTitle="Configuración"
      headerMeta={initialData.org.slug}
      headerStatus="Activo"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-polaris-ink">
              Configuración general
            </h1>
            <p className="mt-0.5 text-xs text-polaris-muted">
              Reglas de atribución, branding en la pantalla de cliente y
              credenciales de webhooks.
            </p>
          </div>
          <span className="rounded-full bg-polaris-canvas px-3 py-1 font-mono text-xs text-polaris-muted ring-1 ring-polaris-border">
            org: {initialData.org.slug}
          </span>
        </div>

        {saveMessage ? (
          <div className="rounded-xl border border-emerald-200 bg-polaris-successBg px-4 py-3 text-xs font-medium text-polaris-successInk">
            {saveMessage}
          </div>
        ) : null}

        {saveError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {saveError}
          </div>
        ) : null}

        <form
          onSubmit={handleSaveSettings}
          className="grid gap-5 lg:grid-cols-12"
        >
          <div className="space-y-5 lg:col-span-7">
            {/* Attribution Rules Card */}
            <section className="rounded-xl border border-polaris-border bg-polaris-surface p-5 shadow-polaris">
              <h2 className="mb-4 text-sm font-semibold text-polaris-ink">
                Perfil de Marca y Reglas de Atribución
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    Nombre comercial de la marca
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-polaris-ink">
                      Ventana de atribución (días)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      required
                      value={windowDays}
                      onChange={(e) => setWindowDays(e.target.value)}
                      className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 font-mono text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-polaris-muted">
                      Días posteriores al tap NFC para atribuir órdenes online.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-polaris-ink">
                      Comisión de cajero (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      required
                      value={commissionPct}
                      onChange={(e) => setCommissionPct(e.target.value)}
                      className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 font-mono text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-polaris-muted">
                      Porcentaje asignado al vendedor por orden atribuida.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    WhatsApp por defecto para nuevas tarjetas NFC
                  </label>
                  <input
                    type="tel"
                    placeholder="+525512345678"
                    value={whatsappDefault}
                    onChange={(e) => setWhatsappDefault(e.target.value)}
                    className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 font-mono text-sm text-polaris-ink placeholder:text-polaris-subtle focus:border-chads-accent focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* White-label Branding Card */}
            <section className="rounded-xl border border-polaris-border bg-polaris-surface p-5 shadow-polaris">
              <div className="mb-4 flex items-center gap-2">
                <Palette className="h-4 w-4 text-chads-accent" />
                <h2 className="text-sm font-semibold text-polaris-ink">
                  Apariencia en pantalla del cliente ({initialData.idDomain}/claim)
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    Color de marca (#HEX)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={safeColor}
                      onChange={(e) =>
                        setBrandColor(e.target.value.toUpperCase())
                      }
                      className="h-10 w-12 cursor-pointer rounded-lg border border-polaris-borderStrong bg-white p-1"
                    />
                    <input
                      type="text"
                      value={brandColor}
                      onChange={(e) =>
                        setBrandColor(e.target.value.toUpperCase())
                      }
                      className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 font-mono text-sm text-polaris-ink focus:border-chads-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    URL del Logo (HTTPS opcional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://tumarca.mx/logo.png"
                    value={brandLogoUrl}
                    onChange={(e) => setBrandLogoUrl(e.target.value)}
                    className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 font-mono text-xs text-polaris-ink placeholder:text-polaris-subtle focus:border-chads-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-chads-accentHover disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Guardando..." : "Guardar configuración"}
                </button>
              </div>
            </section>
          </div>

          {/* Live Light-Mode Client Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-polaris-border bg-polaris-surface p-5 shadow-polaris">
              <p className="mb-3 text-xs font-semibold text-polaris-ink">
                Vista previa · Pantalla móvil al cliente
              </p>

              <div className="mx-auto max-w-xs rounded-2xl border border-polaris-border bg-polaris-canvas p-4">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {brandLogoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={brandLogoUrl}
                        alt={name}
                        className="h-8 w-8 rounded-lg border border-polaris-border bg-white object-contain p-0.5"
                      />
                    ) : (
                      <div
                        className="flex h-8 w-8 items-center justify-center rounded-lg font-mono text-[11px] font-bold"
                        style={{ backgroundColor: safeColor, color: accentFg }}
                      >
                        {initials}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-polaris-ink">
                        {name || "Tu Marca"}
                      </p>
                      <p className="text-[10px] text-polaris-muted">
                        Sucursal Principal
                      </p>
                    </div>
                  </div>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: `${safeColor}1A`,
                      color: safeColor,
                    }}
                  >
                    NFC
                  </span>
                </div>

                <div className="rounded-xl border border-polaris-border bg-white p-4 shadow-polaris">
                  <div
                    className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: safeColor }}
                  >
                    <Sparkles className="h-3 w-3" />
                    Beneficio en tienda
                  </div>
                  <p className="mt-1.5 text-sm font-semibold leading-snug text-polaris-ink">
                    10% OFF en tu próxima compra online
                  </p>
                  <p className="mt-1 text-[11px] text-polaris-muted">
                    Activa tu cupón en menos de 10 segundos.
                  </p>
                  <div
                    className="mt-4 rounded-lg py-2.5 text-center text-xs font-semibold"
                    style={{ backgroundColor: safeColor, color: accentFg }}
                  >
                    Recibir cupón por WhatsApp
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Webhooks & Secret Card */}
        <section className="rounded-xl border border-polaris-border bg-polaris-surface p-5 shadow-polaris">
          <div className="mb-4 flex items-center gap-2">
            <Webhook className="h-4 w-4 text-chads-accent" />
            <h2 className="text-sm font-semibold text-polaris-ink">
              Webhooks, Secreto HMAC y Prueba en Vivo
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-polaris-muted">
                    Endpoint de Órdenes (Shopify / Tiendanube)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("orders-url", webhookUrl)}
                    className="text-xs font-medium text-polaris-infoInk hover:underline"
                  >
                    {copiedId === "orders-url" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg border border-polaris-border bg-polaris-canvas p-3 font-mono text-xs text-polaris-ink">
                  {webhookUrl}
                </pre>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-polaris-muted">
                    Endpoint WhatsApp Bridge (Meta Cloud API / Twilio)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("wa-url", whatsappWebhookUrl)}
                    className="text-xs font-medium text-polaris-infoInk hover:underline"
                  >
                    {copiedId === "wa-url" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-lg border border-polaris-border bg-polaris-canvas p-3 font-mono text-xs text-polaris-ink">
                  {whatsappWebhookUrl}
                </pre>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-polaris-muted">
                    <KeyRound className="h-3.5 w-3.5 text-chads-accent" />
                    Webhook Secret (HMAC-SHA256)
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs text-polaris-muted hover:text-polaris-ink"
                    >
                      {showSecret ? (
                        <>
                          <EyeOff className="h-3 w-3" /> Ocultar
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" /> Mostrar
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText("secret", webhookSecret)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-polaris-infoInk hover:underline"
                    >
                      {copiedId === "secret" ? (
                        <>
                          <Check className="h-3 w-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copiar
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-full overflow-x-auto rounded-lg border border-polaris-border bg-polaris-canvas px-3 py-2.5 font-mono text-xs text-polaris-ink">
                    {showSecret
                      ? webhookSecret
                      : "•".repeat(Math.min(webhookSecret.length, 32))}
                  </div>
                  <button
                    type="button"
                    onClick={handleRotateSecret}
                    disabled={rotating}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-polaris-borderStrong bg-white px-3 py-2.5 text-xs font-medium text-polaris-ink transition-colors hover:bg-polaris-canvas disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`}
                    />
                    Rotar
                  </button>
                </div>
              </div>
            </div>

            {/* Live Webhook Self-Test */}
            <div className="rounded-xl border border-polaris-border bg-polaris-canvas p-4 lg:col-span-5">
              <p className="text-xs font-semibold text-polaris-ink">
                Probar Webhook Firmado en Vivo
              </p>
              <p className="mt-1 text-[11px] text-polaris-muted">
                Envía un evento firmado con tu secreto actual al motor de
                atribución y valida la respuesta real.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    Plataforma simulada
                  </label>
                  <select
                    value={testPlatform}
                    onChange={(e) =>
                      setTestPlatform(e.target.value as EcommercePlatform)
                    }
                    className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                  >
                    <option value="shopify">Shopify (HMAC base64)</option>
                    <option value="tiendanube">Tiendanube (HMAC hex)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    Correo de cliente en orden de prueba
                  </label>
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 font-mono text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleTestWebhook}
                  disabled={testing}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#161616] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-black disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5 text-chads-accent" />
                  {testing ? "Enviando prueba..." : "Probar Webhook ahora"}
                </button>

                {testResult ? (
                  <div className="space-y-1.5 pt-1">
                    <span
                      className={
                        testResult.ok
                          ? "inline-block rounded-full bg-polaris-successBg px-2.5 py-0.5 font-mono text-[11px] font-medium text-polaris-successInk"
                          : "inline-block rounded-full bg-red-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-red-700"
                      }
                    >
                      HTTP {testResult.httpStatus}
                    </span>
                    <pre className="max-h-44 overflow-auto rounded-lg border border-polaris-border bg-white p-2.5 font-mono text-[11px] text-polaris-ink">
                      {JSON.stringify(testResult.body, null, 2)}
                    </pre>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>
    </PolarisShell>
  );
}
