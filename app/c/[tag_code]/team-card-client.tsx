"use client";

import dynamic from "next/dynamic";
import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  UserPlus,
  X,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import {
  escapeVCard,
  formatMexicoWhatsApp,
  getSafeHref,
} from "@/lib/security/sanitize";
import type { PublicTeamCardProfile } from "@/lib/types/database";

// Lazy-loaded ONLY when the rep taps "Acceso vendedor" — zero JS cost for prospects
const SellerFieldDrawer = dynamic(
  () => import("./seller-field-drawer").then((m) => m.SellerFieldDrawer),
  { ssr: false }
);

const INTEREST_CHIPS = ["Cotización", "Información", "Agendar llamada"];

interface TeamCardClientProps {
  profile: PublicTeamCardProfile;
  publicUrl: string;
  openExpoOnLoad: boolean;
  isDemo: boolean;
}

export function TeamCardClient({
  profile,
  publicUrl,
  openExpoOnLoad,
  isDemo,
}: TeamCardClientProps) {
  const accent = profile.brand_color || "#FF5500";
  const [activeEventName, setActiveEventName] = useState<string | null>(
    profile.active_event_name
  );

  // Inline 3-field lead capture
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [prospectName, setProspectName] = useState("");
  const [prospectWhatsapp, setProspectWhatsapp] = useState("");
  const [prospectCompany, setProspectCompany] = useState("");
  const [selectedInterest, setSelectedInterest] = useState(INTEREST_CHIPS[0]);
  const [honeypot, setHoneypot] = useState("");
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSuccessWaUrl, setLeadSuccessWaUrl] = useState<string | null>(null);

  // Soft Expo Exchange Modal (?expo=1 or expo_mode_default)
  const [showExpoModal, setShowExpoModal] = useState(openExpoOnLoad);
  const [expoName, setExpoName] = useState("");
  const [expoWhatsapp, setExpoWhatsapp] = useState("");
  const [expoCompany, setExpoCompany] = useState("");
  const [expoHoneypot, setExpoHoneypot] = useState("");
  const [submittingExpo, setSubmittingExpo] = useState(false);
  const [expoError, setExpoError] = useState<string | null>(null);
  const [expoDoneWaUrl, setExpoDoneWaUrl] = useState<string | null>(null);

  // Discreet Seller Field Panel (lazy loaded)
  const [showSellerDrawer, setShowSellerDrawer] = useState(false);
  const [vcardToast, setVcardToast] = useState(false);

  const firstName = profile.seller_name.split(/\s+/)[0] || profile.seller_name;
  const waDirectUrl = `https://wa.me/${formatMexicoWhatsApp(
    profile.whatsapp_number
  )}?text=${encodeURIComponent(
    `Hola ${firstName}, un gusto saludarte. Me gustaría recibir información.`
  )}`;

  const safeCatalogUrl = getSafeHref(profile.catalog_url, null);
  const safeMapsUrl = getSafeHref(profile.maps_url, null);

  function handleSaveVCard() {
    const lines = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${escapeVCard(profile.seller_name)}`,
      `N:${escapeVCard(profile.seller_name)};;;;`,
      `ORG:${escapeVCard(profile.organization_name)}`,
      `TITLE:${escapeVCard(profile.role_title)}`,
      `TEL;TYPE=CELL:${profile.phone_e164.replace(/[^\d+]/g, "")}`,
    ];
    if (profile.email) {
      lines.push(`EMAIL;TYPE=INTERNET:${escapeVCard(profile.email)}`);
    }
    lines.push(`URL:${escapeVCard(publicUrl)}`);
    if (profile.note_text) {
      lines.push(`NOTE:${escapeVCard(profile.note_text)}`);
    }
    lines.push("END:VCARD");

    const blob = new Blob([lines.join("\r\n")], {
      type: "text/vcard;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${profile.seller_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.vcf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setVcardToast(true);
    window.setTimeout(() => setVcardToast(false), 2600);
  }

  async function submitLeadPayload(params: {
    name: string;
    whatsapp: string;
    company: string;
    interest: string;
    source: string;
    website: string;
  }): Promise<{ ok: boolean; whatsappUrl?: string; error?: string }> {
    const cleanName = params.name.trim();
    const digits = formatMexicoWhatsApp(params.whatsapp);

    if (cleanName.length < 2) {
      return { ok: false, error: "Por favor escribe tu nombre completo." };
    }
    if (digits.length < 10 || digits.length > 15) {
      return {
        ok: false,
        error: "Ingresa un WhatsApp válido de 10 dígitos.",
      };
    }

    if (isDemo) {
      const demoWa = `https://wa.me/${formatMexicoWhatsApp(
        profile.whatsapp_number
      )}?text=${encodeURIComponent(
        `Hola ${firstName}, soy ${cleanName}${
          params.company ? ` de ${params.company}` : ""
        }. Te compartí mis datos desde tu tarjeta Chads (${params.interest}).`
      )}`;
      return { ok: true, whatsappUrl: demoWa };
    }

    const res = await fetch("/api/team/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tagCode: profile.tag_code,
        prospectName: cleanName,
        prospectWhatsapp: digits,
        prospectCompany: params.company.trim() || undefined,
        interest: params.interest,
        source: params.source,
        activeEventName: activeEventName ?? undefined,
        website: params.website,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      whatsappUrl?: string;
      error?: string;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error ?? "No se pudieron enviar tus datos. Intenta de nuevo.",
      };
    }

    return { ok: true, whatsappUrl: data.whatsappUrl ?? waDirectUrl };
  }

  async function handleLeadSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLeadError(null);
    setSubmittingLead(true);
    try {
      const result = await submitLeadPayload({
        name: prospectName,
        whatsapp: prospectWhatsapp,
        company: prospectCompany,
        interest: selectedInterest,
        source: "Tarjeta NFC / QR",
        website: honeypot,
      });
      if (!result.ok) {
        setLeadError(result.error ?? "Verifica los campos.");
        return;
      }
      setLeadSuccessWaUrl(result.whatsappUrl ?? waDirectUrl);
    } catch {
      setLeadError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSubmittingLead(false);
    }
  }

  async function handleExpoSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setExpoError(null);
    setSubmittingExpo(true);
    try {
      const result = await submitLeadPayload({
        name: expoName,
        whatsapp: expoWhatsapp,
        company: expoCompany,
        interest: "Intercambio en evento",
        source: "Modo Expo (NFC / QR)",
        website: expoHoneypot,
      });
      if (!result.ok) {
        setExpoError(result.error ?? "Verifica tus datos.");
        return;
      }
      setExpoDoneWaUrl(result.whatsappUrl ?? waDirectUrl);
    } catch {
      setExpoError("Error de conexión. Intenta nuevamente.");
    } finally {
      setSubmittingExpo(false);
    }
  }

  return (
    <div className="bg-blueprint-subtle min-h-screen font-lato text-[#111111]">
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-4 py-6">
        <section
          aria-label={`Perfil ejecutivo de ${profile.seller_name}`}
          className="overflow-hidden rounded-3xl border border-polaris-border bg-white shadow-polaris"
        >
          {/* Corporate Header */}
          <header
            className="px-6 pb-6 pt-6 text-white"
            style={{
              background: `linear-gradient(145deg, #111214 0%, #1F2024 65%, ${accent} 180%)`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 backdrop-blur-xs">
                <span
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {profile.brand_mark}
                </span>
                <span className="text-[11px] font-semibold tracking-wide text-white/95 uppercase">
                  {profile.organization_name}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-md ring-2 ring-white/20"
                style={{ backgroundColor: accent }}
              >
                {profile.initials}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold tracking-tight text-white">
                  {profile.seller_name}
                </h1>
                <p className="mt-0.5 text-sm font-medium text-white/85">
                  {profile.role_title}
                </p>
                {profile.city ? (
                  <p className="mt-1 flex items-center gap-1 text-xs text-white/70">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{profile.city}</span>
                  </p>
                ) : null}
              </div>
            </div>
          </header>

          {/* Action Body */}
          <div className="space-y-3.5 px-5 py-5">
            {/* Primary CTA: Bidirectional Lead Capture */}
            <button
              type="button"
              onClick={() => setShowLeadForm((v) => !v)}
              aria-expanded={showLeadForm}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              style={{ backgroundColor: accent }}
            >
              <UserPlus className="h-4 w-4" />
              <span>Dejar mis datos / Solicitar info</span>
            </button>

            {/* 3-Field Lead Micro-Form */}
            {showLeadForm ? (
              <div className="rounded-2xl border border-polaris-border bg-polaris-canvas/70 p-4">
                {leadSuccessWaUrl ? (
                  <div className="space-y-3 text-center">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-polaris-successBg text-polaris-successInk">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-polaris-ink">
                        ¡Listo! Tus datos fueron enviados a {firstName}
                      </p>
                      <p className="mt-1 text-xs text-polaris-muted">
                        Si prefieres atención inmediata, inicia conversación por
                        WhatsApp ahora mismo.
                      </p>
                    </div>
                    <a
                      href={leadSuccessWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Continuar por WhatsApp
                    </a>
                  </div>
                ) : (
                  <form onSubmit={handleLeadSubmit} className="space-y-3" noValidate>
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-polaris-ink">
                        Compárteme tus datos
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowLeadForm(false)}
                        aria-label="Cerrar formulario"
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-polaris-muted hover:bg-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Honeypot field */}
                    <div className="sr-only" aria-hidden="true">
                      <label htmlFor="lead-website-hp">Sitio web</label>
                      <input
                        id="lead-website-hp"
                        name="website"
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prospect-name"
                        className="mb-1 block text-xs font-medium text-polaris-ink"
                      >
                        Tu nombre *
                      </label>
                      <input
                        id="prospect-name"
                        type="text"
                        required
                        maxLength={100}
                        autoComplete="name"
                        value={prospectName}
                        onChange={(e) => setProspectName(e.target.value)}
                        placeholder="Ej. Roberto Martínez"
                        className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong bg-white px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prospect-wa"
                        className="mb-1 block text-xs font-medium text-polaris-ink"
                      >
                        Tu WhatsApp (10 dígitos) *
                      </label>
                      <input
                        id="prospect-wa"
                        type="tel"
                        inputMode="numeric"
                        required
                        maxLength={20}
                        autoComplete="tel"
                        value={prospectWhatsapp}
                        onChange={(e) => setProspectWhatsapp(e.target.value)}
                        placeholder="Ej. 81 1234 5678"
                        className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong bg-white px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="prospect-company"
                        className="mb-1 block text-xs font-medium text-polaris-ink"
                      >
                        Empresa / Interés (opcional)
                      </label>
                      <input
                        id="prospect-company"
                        type="text"
                        maxLength={120}
                        autoComplete="organization"
                        value={prospectCompany}
                        onChange={(e) => setProspectCompany(e.target.value)}
                        placeholder="Ej. Grupo Regio"
                        className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong bg-white px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {INTEREST_CHIPS.map((chip) => {
                          const active = selectedInterest === chip;
                          return (
                            <button
                              key={chip}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setSelectedInterest(chip)}
                              className={
                                active
                                  ? "min-h-[44px] rounded-xl bg-polaris-ink px-3 py-2 text-xs font-semibold text-white"
                                  : "min-h-[44px] rounded-xl border border-polaris-border bg-white px-3 py-2 text-xs font-medium text-polaris-muted hover:text-polaris-ink"
                              }
                            >
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {leadError ? (
                      <p
                        role="status"
                        className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                      >
                        {leadError}
                      </p>
                    ) : null}

                    <button
                      type="submit"
                      disabled={submittingLead}
                      className="min-h-[48px] w-full rounded-xl bg-polaris-ink px-4 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
                    >
                      {submittingLead ? "Enviando..." : "Enviar mis datos"}
                    </button>

                    <p className="text-center text-[11px] text-polaris-muted">
                      Tus datos se utilizan únicamente para dar seguimiento a tu
                      solicitud.
                    </p>
                  </form>
                )}
              </div>
            ) : null}

            {/* Secondary CTA: 1-Tap Native vCard */}
            <button
              type="button"
              onClick={handleSaveVCard}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-polaris-borderStrong bg-white px-4 py-3 text-sm font-semibold text-polaris-ink hover:bg-polaris-canvas"
            >
              <Save className="h-4 w-4 text-chads-accent" />
              <span>Guardar contacto en mi agenda</span>
            </button>

            {vcardToast ? (
              <p
                role="status"
                className="rounded-xl bg-polaris-successBg px-3 py-2 text-center text-xs font-medium text-polaris-successInk"
              >
                Archivo de contacto descargado. Ábrelo para guardarlo en tu
                agenda.
              </p>
            ) : null}

            {/* Quick 2x2 Action Grid */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <a
                href={waDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-polaris-border bg-polaris-canvas/60 px-3.5 py-3 hover:border-polaris-borderStrong hover:bg-polaris-canvas"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-polaris-ink">
                    WhatsApp
                  </span>
                  <span className="block truncate text-[11px] text-polaris-muted">
                    Mensaje directo
                  </span>
                </span>
              </a>

              <a
                href={`tel:${profile.phone_e164}`}
                className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-polaris-border bg-polaris-canvas/60 px-3.5 py-3 hover:border-polaris-borderStrong hover:bg-polaris-canvas"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-polaris-ink ring-1 ring-polaris-border">
                  <Phone className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-polaris-ink">
                    Llamar
                  </span>
                  <span className="block truncate text-[11px] text-polaris-muted">
                    {profile.phone_pretty}
                  </span>
                </span>
              </a>

              {safeCatalogUrl ? (
                <a
                  href={safeCatalogUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-polaris-border bg-polaris-canvas/60 px-3.5 py-3 hover:border-polaris-borderStrong hover:bg-polaris-canvas"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-polaris-ink ring-1 ring-polaris-border">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-polaris-ink">
                      Catálogo
                    </span>
                    <span className="block truncate text-[11px] text-polaris-muted">
                      Ver portafolio
                    </span>
                  </span>
                </a>
              ) : null}

              {safeMapsUrl ? (
                <a
                  href={safeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-polaris-border bg-polaris-canvas/60 px-3.5 py-3 hover:border-polaris-borderStrong hover:bg-polaris-canvas"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-polaris-ink ring-1 ring-polaris-border">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-polaris-ink">
                      Oficina
                    </span>
                    <span className="block truncate text-[11px] text-polaris-muted">
                      Google Maps
                    </span>
                  </span>
                </a>
              ) : null}
            </div>

            {profile.note_text ? (
              <div className="rounded-2xl border border-polaris-border bg-polaris-canvas/50 px-4 py-3 text-xs leading-relaxed text-polaris-muted">
                <strong className="font-semibold text-polaris-ink">
                  {profile.note_title}
                </strong>{" "}
                {profile.note_text}
              </div>
            ) : null}
          </div>

          {/* Discreet Footer with Chads Branding + Seller Access */}
          <footer className="flex items-center justify-between border-t border-polaris-border bg-polaris-canvas/50 px-5 py-3">
            <div className="flex items-center gap-2 text-[11px] text-polaris-muted">
              <ChadsLogo variant="mark" size="sm" />
              <span>Tarjeta digital Chads</span>
            </div>
            <button
              type="button"
              onClick={() => setShowSellerDrawer(true)}
              className="min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium text-polaris-muted hover:bg-white hover:text-polaris-ink"
            >
              Acceso vendedor
            </button>
          </footer>
        </section>
      </main>

      {/* Soft Expo Mode Modal (?expo=1 or expo_mode_default) */}
      {showExpoModal ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="expo-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {profile.initials}
                </div>
                <div>
                  <h2
                    id="expo-modal-title"
                    className="text-sm font-semibold text-polaris-ink"
                  >
                    Comparte tu contacto con {firstName}
                  </h2>
                  <p className="text-xs text-polaris-muted">
                    {profile.organization_name} · {profile.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExpoModal(false)}
                aria-label="Cerrar ventana"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {expoDoneWaUrl ? (
              <div className="mt-5 space-y-3 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-polaris-successBg text-polaris-successInk">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-polaris-ink">
                  ¡Contacto compartido con {firstName}!
                </p>
                <a
                  href={expoDoneWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Abrir WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setShowExpoModal(false)}
                  className="min-h-[44px] w-full rounded-xl text-xs font-medium text-polaris-muted hover:text-polaris-ink"
                >
                  Ver perfil completo
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleExpoSubmit}
                className="mt-4 space-y-3"
                noValidate
              >
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="expo-hp">Sitio web</label>
                  <input
                    id="expo-hp"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={expoHoneypot}
                    onChange={(e) => setExpoHoneypot(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="expo-name"
                    className="mb-1 block text-xs font-medium text-polaris-ink"
                  >
                    Tu nombre *
                  </label>
                  <input
                    id="expo-name"
                    type="text"
                    required
                    maxLength={100}
                    value={expoName}
                    onChange={(e) => setExpoName(e.target.value)}
                    placeholder="Ej. Roberto Martínez"
                    className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="expo-wa"
                    className="mb-1 block text-xs font-medium text-polaris-ink"
                  >
                    Tu WhatsApp (10 dígitos) *
                  </label>
                  <input
                    id="expo-wa"
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={20}
                    value={expoWhatsapp}
                    onChange={(e) => setExpoWhatsapp(e.target.value)}
                    placeholder="Ej. 81 1234 5678"
                    className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="expo-company"
                    className="mb-1 block text-xs font-medium text-polaris-ink"
                  >
                    Empresa / Interés (opcional)
                  </label>
                  <input
                    id="expo-company"
                    type="text"
                    maxLength={120}
                    value={expoCompany}
                    onChange={(e) => setExpoCompany(e.target.value)}
                    placeholder="Ej. Grupo Regio · Cotización"
                    className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                  />
                </div>

                {expoError ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {expoError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submittingExpo}
                  className="min-h-[48px] w-full rounded-xl px-4 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                >
                  {submittingExpo ? "Compartiendo..." : "Compartir y ver perfil"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowExpoModal(false)}
                  className="min-h-[44px] w-full rounded-xl text-xs font-medium text-polaris-muted hover:bg-polaris-canvas hover:text-polaris-ink"
                >
                  Omitir y ver perfil
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {/* Lazy-Loaded Seller Field Panel (PIN + GPS Check-in + Paper Card OCR) */}
      {showSellerDrawer ? (
        <SellerFieldDrawer
          tagCode={profile.tag_code}
          sellerName={profile.seller_name}
          publicUrl={publicUrl}
          initialEventName={activeEventName}
          isDemo={isDemo}
          onEventChange={setActiveEventName}
          onClose={() => setShowSellerDrawer(false)}
        />
      ) : null}
    </div>
  );
}
