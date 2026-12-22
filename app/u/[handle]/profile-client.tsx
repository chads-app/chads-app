"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  MessageCircle,
  Phone,
  QrCode,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import type { ProfileBookingConfig } from "@/lib/booking/calendar";
import type {
  ProfileBannerStyle,
  ProfileButtonShape,
  ProfileThemeStyle,
  SocialLinkItem,
} from "@/lib/types/database";

const ProfileQrCard = dynamic(
  () => import("@/components/profile-qr-card").then((m) => m.ProfileQrCard),
  { ssr: false }
);

const ProfileBookingModal = dynamic(
  () =>
    import("@/components/profile-booking-modal").then(
      (m) => m.ProfileBookingModal
    ),
  { ssr: false }
);

const ProfileConciergeDrawer = dynamic(
  () =>
    import("@/components/profile-concierge-drawer").then(
      (m) => m.ProfileConciergeDrawer
    ),
  { ssr: false }
);

export interface PublicProfileData {
  isDemo: boolean;
  handle: string;
  publicUrl: string;
  displayName: string;
  jobTitle: string | null;
  companyName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  websiteUrl: string | null;
  websiteLabel?: string | null;
  accentColor: string;
  themeStyle: ProfileThemeStyle;
  bannerStyle: ProfileBannerStyle;
  bannerSecondaryColor?: string | null;
  bannerImageUrl: string | null;
  buttonShape?: ProfileButtonShape;
  socialLinks: SocialLinkItem[];
  canCaptureLead: boolean;
  bookingEnabled?: boolean;
  bookingConfig?: ProfileBookingConfig;
  aiConciergeEnabled?: boolean;
  source: "nfc_card" | "digital_card";
}

function getLinkIcon(label: string, url: string) {
  const h = `${label} ${url}`.toLowerCase();
  if (h.includes("linkedin")) return Linkedin;
  if (h.includes("instagram")) return Instagram;
  if (h.includes("calendly") || h.includes("agendar")) return Calendar;
  return Globe;
}

export function PublicProfileClient({ data }: { data: PublicProfileData }) {
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showConciergeModal, setShowConciergeModal] = useState(false);
  const [showAllChannels, setShowAllChannels] = useState(false);
  const [sharedToast, setSharedToast] = useState(false);
  const [desktopQrUrl, setDesktopQrUrl] = useState<string | null>(null);
  const [leadSource, setLeadSource] = useState<"nfc_card" | "digital_card">(
    data.source
  );
  const [demoThemeOverride, setDemoThemeOverride] =
    useState<ProfileThemeStyle | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initials =
    data.displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "CH";

  const waDigits = (data.whatsapp ?? data.phone ?? "").replace(/\D/g, "");
  const accent = data.accentColor || "#FF5500";
  const bannerSecondary = data.bannerSecondaryColor || "#111111";
  const buttonShape: ProfileButtonShape = data.buttonShape ?? "rounded";
  const btnRadiusClass =
    buttonShape === "pill"
      ? "rounded-full"
      : buttonShape === "square"
        ? "rounded-none"
        : "rounded-2xl";
  const tileRadiusClass =
    buttonShape === "pill"
      ? "rounded-3xl"
      : buttonShape === "square"
        ? "rounded-none"
        : "rounded-2xl";
  const effectiveTheme =
    data.isDemo && demoThemeOverride ? demoThemeOverride : data.themeStyle;
  const isDark = effectiveTheme === "dark";
  const isBrand = effectiveTheme === "brand";

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("src") === "nfc") {
      setLeadSource("nfc_card");
    }
    if (data.isDemo) {
      const t = params.get("theme");
      if (t === "dark" || t === "brand" || t === "light") {
        setDemoThemeOverride(t);
      }
      return;
    }

    const viewEndpoint = `/api/profiles/${encodeURIComponent(data.handle)}/view`;
    if (typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(viewEndpoint);
    } else {
      fetch(viewEndpoint, { method: "POST", keepalive: true }).catch(() => {});
    }
  }, [data.handle, data.isDemo]);

  useEffect(() => {
    // Only load QR library and generate preview on desktop viewports
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(min-width: 1024px)").matches
    ) {
      return;
    }
    let active = true;
    import("qrcode")
      .then((mod) =>
        mod.default.toDataURL(data.publicUrl, {
          errorCorrectionLevel: "M",
          width: 140,
          margin: 1,
          color: { dark: "#111111", light: "#FFFFFF" },
        })
      )
      .then((url) => {
        if (active) setDesktopQrUrl(url);
      })
      .catch(() => {
        if (active) setDesktopQrUrl(null);
      });
    return () => {
      active = false;
    };
  }, [data.publicUrl]);

  async function handleShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: data.displayName,
          text: [data.jobTitle, data.companyName].filter(Boolean).join(" · "),
          url: data.publicUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(data.publicUrl);
      setSharedToast(true);
      window.setTimeout(() => setSharedToast(false), 2200);
    } catch {
      // ignore
    }
  }

  function handleDownloadVCard() {
    if (data.isDemo) {
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${data.displayName}`,
        `N:${data.displayName};;;;`,
        data.companyName ? `ORG:${data.companyName}` : "",
        data.jobTitle ? `TITLE:${data.jobTitle}` : "",
        data.phone ? `TEL;TYPE=CELL:${data.phone}` : "",
        data.email ? `EMAIL;TYPE=INTERNET:${data.email}` : "",
        data.websiteUrl ? `URL:${data.websiteUrl}` : "",
        "END:VCARD",
      ]
        .filter(Boolean)
        .join("\r\n");

      const blob = new Blob([lines], { type: "text/vcard;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.handle}.vcf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }

    window.location.href = `/api/profiles/${encodeURIComponent(data.handle)}/vcard`;
  }

  async function handleSubmitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (data.isDemo) {
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/profiles/${encodeURIComponent(data.handle)}/lead`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            full_name: fullName.trim(),
            phone: phone.trim() || undefined,
            email: email.trim() || undefined,
            company: company.trim() || undefined,
            notes: notes.trim() || undefined,
            source: leadSource,
          }),
        }
      );

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "No se pudieron enviar tus datos.");
        return;
      }

      setSubmitted(true);
    } catch {
      setError("Error de red al enviar tus datos.");
    } finally {
      setSubmitting(false);
    }
  }

  // Build unified clean tile grid matching the Chads UX mockup
  const actionTiles: Array<{
    label: string;
    href: string;
    external?: boolean;
    Icon: typeof Phone;
  }> = [];

  if (data.phone) {
    actionTiles.push({
      label: "Teléfono",
      href: `tel:${data.phone.replace(/[^\d+]/g, "")}`,
      Icon: Phone,
    });
  }
  if (waDigits) {
    actionTiles.push({
      label: "WhatsApp",
      href: `https://wa.me/${waDigits}`,
      external: true,
      Icon: MessageCircle,
    });
  }
  if (data.email) {
    actionTiles.push({
      label: "Correo",
      href: `mailto:${data.email}`,
      Icon: Mail,
    });
  }
  for (const link of data.socialLinks) {
    actionTiles.push({
      label: link.label,
      href: link.url,
      external: true,
      Icon: getLinkIcon(link.label, link.url),
    });
  }
  if (data.websiteUrl) {
    actionTiles.push({
      label: data.websiteLabel?.trim() || "Sitio web",
      href: data.websiteUrl,
      external: true,
      Icon: Globe,
    });
  }

  const pageBgClass = isDark
    ? "bg-[#0B0B0C] text-zinc-100"
    : isBrand
      ? "text-white"
      : "bg-blueprint-subtle font-lato text-[#111111]";

  const cardSurfaceClass = isDark
    ? "border-[#25252A] bg-[#141416] text-zinc-100"
    : "border-polaris-border bg-white text-polaris-ink shadow-card";

  return (
    <div
      className={`min-h-screen ${pageBgClass}`}
      style={
        isBrand
          ? {
              background: `linear-gradient(160deg, ${accent} 0%, ${bannerSecondary} 100%)`,
            }
          : undefined
      }
    >
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between px-4 py-4 sm:max-w-2xl sm:px-6 sm:py-6 lg:max-w-[920px] lg:justify-center lg:gap-6 lg:py-8">
        <div className="space-y-3 sm:space-y-4">
          {/* Top Utility Row (scales cleanly Mobile -> Tablet -> Desktop) */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ChadsLogo
                variant="lockup"
                size="xs"
                tone={isDark || isBrand ? "dark" : "light"}
                className="hidden sm:inline-flex"
              />
              {data.isDemo ? (
                <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#111111] shadow-polaris">
                  Vista demo
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              {data.aiConciergeEnabled && !data.isDemo ? (
                <button
                  type="button"
                  onClick={() => setShowConciergeModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3 py-1.5 text-xs font-bold text-white shadow-polaris transition-colors hover:bg-[#334155]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FF5500]" />
                  Preguntar
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className={
                  isDark
                    ? "inline-flex items-center gap-1.5 rounded-xl border border-[#2A2A30] bg-[#161619] px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-zinc-500"
                    : "inline-flex items-center gap-1.5 rounded-xl border border-polaris-border bg-white px-3 py-1.5 text-xs font-bold text-polaris-ink shadow-polaris hover:bg-polaris-surfaceHover"
                }
              >
                <QrCode className="h-3.5 w-3.5" />
                QR
              </button>
              <button
                type="button"
                onClick={handleShare}
                className={
                  isDark
                    ? "inline-flex items-center gap-1.5 rounded-xl border border-[#2A2A30] bg-[#161619] px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-zinc-500"
                    : "inline-flex items-center gap-1.5 rounded-xl border border-polaris-border bg-white px-3 py-1.5 text-xs font-bold text-polaris-ink shadow-polaris hover:bg-polaris-surfaceHover"
                }
              >
                <Share2 className="h-3.5 w-3.5" />
                {sharedToast ? "Copiado" : "Compartir"}
              </button>
            </div>
          </div>

          {/* Main Responsive Executive Card (Mobile 1-fold -> Tablet wide -> Desktop 2-col) */}
          <section
            className={`overflow-hidden rounded-3xl border shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] ${cardSurfaceClass}`}
          >
            {/* Customizable Top Banner (Solid, Gradient, or Custom Image) */}
            <div
              className="relative h-24 w-full overflow-hidden sm:h-36 lg:h-44"
              style={
                data.bannerStyle === "solid"
                  ? { backgroundColor: accent }
                  : {
                      background: `linear-gradient(135deg, ${accent} 0%, ${bannerSecondary} 100%)`,
                    }
              }
            >
              {data.bannerStyle === "image" && data.bannerImageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={data.bannerImageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10"
                  />
                </>
              ) : null}
            </div>

            {/* Responsive Content Body: Stacked centered on Mobile/Tablet, 2-Column Split on Desktop */}
            <div className="relative z-10 px-5 pb-5 sm:px-8 sm:pb-7 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8 lg:px-9 lg:pb-8">
              {/* LEFT COLUMN (Desktop): Avatar + Identity + Primary CTAs */}
              <div className="-mt-11 text-center sm:-mt-12 lg:col-span-5 lg:-mt-14 lg:text-left">
                <div
                  className={`mx-auto flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full border-4 text-2xl font-black text-white shadow-md sm:h-24 sm:w-24 lg:mx-0 lg:h-28 lg:w-28 ${
                    isDark ? "border-[#141416]" : "border-white"
                  }`}
                  style={{ backgroundColor: accent }}
                >
                  {data.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={data.avatarUrl}
                      alt={data.displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>

                <div className="mt-2.5 lg:mt-4">
                  <h1 className="text-[20px] font-black tracking-tight sm:text-[24px] lg:text-[28px] lg:leading-tight">
                    {data.displayName}
                  </h1>
                  {data.jobTitle || data.companyName ? (
                    <p
                      className={`mt-0.5 text-xs font-bold sm:text-[13.5px] ${
                        isDark ? "text-zinc-400" : "text-polaris-muted"
                      }`}
                    >
                      {[data.jobTitle, data.companyName]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  ) : null}
                  {data.bio ? (
                    <p
                      className={`mt-1.5 line-clamp-2 text-xs leading-relaxed sm:mt-2.5 sm:text-[13.5px] lg:line-clamp-4 ${
                        isDark ? "text-zinc-300" : "text-polaris-muted"
                      }`}
                    >
                      {data.bio}
                    </p>
                  ) : null}
                </div>

                {/* Primary CTAs */}
                <div className="mt-4 space-y-2 sm:mx-auto sm:max-w-sm lg:mx-0 lg:mt-6 lg:max-w-none">
                  <button
                    type="button"
                    onClick={handleDownloadVCard}
                    className={`flex min-h-[44px] w-full items-center justify-center gap-2 ${btnRadiusClass} px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95 lg:min-h-[48px]`}
                    style={{ backgroundColor: accent }}
                  >
                    <UserPlus className="h-4 w-4" />
                    + Guardar contacto
                  </button>

                  {data.bookingEnabled && data.bookingConfig ? (
                    data.bookingConfig.mode !== "chads" &&
                    data.bookingConfig.externalUrl ? (
                      <a
                        href={data.bookingConfig.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={
                          isDark
                            ? `flex min-h-[42px] w-full items-center justify-center gap-2 ${btnRadiusClass} border border-[#FF5500]/50 bg-[#FF5500]/15 px-4 py-2 text-xs font-black text-white hover:bg-[#FF5500]/25 lg:min-h-[46px]`
                            : `flex min-h-[42px] w-full items-center justify-center gap-2 ${btnRadiusClass} bg-[#111111] px-4 py-2 text-xs font-black text-white hover:bg-black lg:min-h-[46px]`
                        }
                      >
                        <Calendar className="h-4 w-4 text-[#FF5500]" />
                        <span>
                          {data.bookingConfig.title || "Agendar reunión"}
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowBookingModal(true)}
                        className={
                          isDark
                            ? `flex min-h-[42px] w-full items-center justify-center gap-2 ${btnRadiusClass} border border-[#FF5500]/50 bg-[#FF5500]/15 px-4 py-2 text-xs font-black text-white hover:bg-[#FF5500]/25 lg:min-h-[46px]`
                            : `flex min-h-[42px] w-full items-center justify-center gap-2 ${btnRadiusClass} bg-[#111111] px-4 py-2 text-xs font-black text-white hover:bg-black lg:min-h-[46px]`
                        }
                      >
                        <Calendar className="h-4 w-4 text-[#FF5500]" />
                        <span>
                          {data.bookingConfig.title || "Agendar reunión"}
                        </span>
                      </button>
                    )
                  ) : null}

                  {data.canCaptureLead ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setError(null);
                        setShowLeadModal(true);
                      }}
                      className={
                        isDark
                          ? `flex min-h-[40px] w-full items-center justify-center gap-2 ${btnRadiusClass} border border-[#2D2D34] bg-[#1B1B20] px-4 py-2 text-xs font-bold text-zinc-100 hover:border-zinc-500 lg:min-h-[44px]`
                          : `flex min-h-[40px] w-full items-center justify-center gap-2 ${btnRadiusClass} border border-polaris-borderStrong bg-white px-4 py-2 text-xs font-bold text-polaris-ink hover:bg-polaris-surfaceHover lg:min-h-[44px]`
                      }
                    >
                      <Send className="h-3.5 w-3.5" />
                      Compartir mis datos con {data.displayName.split(" ")[0]}
                    </button>
                  ) : null}
                </div>
              </div>

              {/* RIGHT COLUMN (Desktop): Channels Grid + Scan-to-Mobile QR Card */}
              <div className="mt-4 text-center sm:mt-6 lg:col-span-7 lg:mt-0 lg:border-l lg:border-slate-200/70 lg:pl-8 lg:pt-6 lg:text-left">
                {actionTiles.length > 0 ? (
                  <div>
                    <div className="flex items-center justify-center lg:justify-between">
                      <p
                        className={`text-[10px] font-black uppercase tracking-[0.14em] ${
                          isDark ? "text-zinc-500" : "text-polaris-subtle"
                        }`}
                      >
                        Canales y Redes
                      </p>
                      <span
                        className={`hidden text-[11px] font-medium lg:inline ${
                          isDark ? "text-zinc-500" : "text-slate-400"
                        }`}
                      >
                        {actionTiles.length} accesos directos
                      </span>
                    </div>

                    {/* Mobile/Tablet: compact 3-col icon tiles (+ Ver más > 6) */}
                    <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-2.5 lg:hidden">
                      {(showAllChannels
                        ? actionTiles
                        : actionTiles.slice(0, 6)
                      ).map((tile, idx) => {
                        const Icon = tile.Icon;
                        return (
                          <a
                            key={`mob-${tile.label}-${idx}`}
                            href={tile.href}
                            target={tile.external ? "_blank" : undefined}
                            rel={
                              tile.external ? "noopener noreferrer" : undefined
                            }
                            className={
                              isDark
                                ? `flex min-h-[66px] flex-col items-center justify-center gap-1.5 ${tileRadiusClass} border border-[#26262C] bg-[#1A1A1F] p-2.5 text-zinc-200 transition-colors hover:border-zinc-500 sm:min-h-[76px]`
                                : `flex min-h-[66px] flex-col items-center justify-center gap-1.5 ${tileRadiusClass} border border-polaris-border bg-[#F8FAFC] p-2.5 text-polaris-ink transition-colors hover:border-polaris-borderStrong hover:bg-white sm:min-h-[76px]`
                            }
                          >
                            <Icon className="h-4 w-4" style={{ color: accent }} />
                            <span className="max-w-full truncate text-[11px] font-bold">
                              {tile.label}
                            </span>
                          </a>
                        );
                      })}
                    </div>

                    {actionTiles.length > 6 ? (
                      <div className="mt-2.5 lg:hidden">
                        <button
                          type="button"
                          onClick={() => setShowAllChannels((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                            isDark
                              ? "bg-white/10 text-zinc-200 hover:bg-white/15"
                              : "bg-slate-100 text-[#111111] hover:bg-slate-200"
                          }`}
                        >
                          {showAllChannels ? (
                            <>
                              <span>Ver menos</span>
                              <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              <span>Ver más (+{actionTiles.length - 6})</span>
                              <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    ) : null}

                    {/* Desktop Web: Rich 2-column executive channel buttons */}
                    <div className="mt-3 hidden grid-cols-2 gap-2.5 lg:grid">
                      {(showAllChannels
                        ? actionTiles
                        : actionTiles.slice(0, 8)
                      ).map((tile, idx) => {
                        const Icon = tile.Icon;
                        return (
                          <a
                            key={`desk-${tile.label}-${idx}`}
                            href={tile.href}
                            target={tile.external ? "_blank" : undefined}
                            rel={
                              tile.external ? "noopener noreferrer" : undefined
                            }
                            className={
                              isDark
                                ? `group flex items-center justify-between gap-3 ${btnRadiusClass} border border-[#26262C] bg-[#1A1A1F] px-4 py-3 text-zinc-100 transition-all hover:border-zinc-500`
                                : `group flex items-center justify-between gap-3 ${btnRadiusClass} border border-slate-200/90 bg-[#F8FAFC] px-4 py-3 text-[#111111] transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-sm`
                            }
                          >
                            <span className="flex min-w-0 items-center gap-3">
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                                style={{
                                  backgroundColor: isDark
                                    ? "rgba(255,255,255,0.06)"
                                    : "#FFFFFF",
                                  border: isDark
                                    ? "1px solid rgba(255,255,255,0.08)"
                                    : "1px solid #E2E8F0",
                                }}
                              >
                                <Icon
                                  className="h-4 w-4"
                                  style={{ color: accent }}
                                />
                              </span>
                              <span className="truncate text-[13.5px] font-bold">
                                {tile.label}
                              </span>
                            </span>
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#111111]" />
                          </a>
                        );
                      })}
                    </div>

                    {actionTiles.length > 8 ? (
                      <div className="mt-3 hidden lg:block">
                        <button
                          type="button"
                          onClick={() => setShowAllChannels((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                            isDark
                              ? "bg-white/10 text-zinc-200 hover:bg-white/15"
                              : "bg-slate-100 text-[#111111] hover:bg-slate-200"
                          }`}
                        >
                          {showAllChannels ? (
                            <>
                              <span>Ver menos</span>
                              <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              <span>Ver más (+{actionTiles.length - 8})</span>
                              <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Desktop-Only Quick Scan-to-Phone QR Bar */}
                <div
                  className={`mt-5 hidden items-center justify-between gap-4 rounded-2xl border p-3.5 lg:flex ${
                    isDark
                      ? "border-[#26262C] bg-[#1A1A1F]"
                      : "border-slate-200/80 bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {desktopQrUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={desktopQrUrl}
                        alt="Código QR del perfil"
                        className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white p-1"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white">
                        <QrCode className="h-6 w-6 text-slate-400" />
                      </div>
                    )}
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-[13px] font-black">
                        <Smartphone
                          className="h-3.5 w-3.5"
                          style={{ color: accent }}
                        />
                        Guárdalo en tu celular
                      </p>
                      <p
                        className={`mt-0.5 text-[11.5px] ${
                          isDark ? "text-zinc-400" : "text-slate-500"
                        }`}
                      >
                        Escanea el código QR con tu cámara para abrir esta
                        tarjeta en tu teléfono.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                      isDark
                        ? "border-white/15 bg-white/5 text-white hover:bg-white/10"
                        : "border-slate-200 bg-white text-[#111111] hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    Ampliar QR
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Viral Chads Growth Footer */}
        <footer className="mt-4 flex justify-center lg:mt-0">
          <a
            href="https://chads.mx/?ref=card"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-[12px] font-bold transition-all ${
              isBrand || isDark
                ? "border-white/15 bg-black/35 text-white/90 hover:bg-black/55"
                : "border-slate-200 bg-white/95 text-slate-600 shadow-xs hover:border-[#FF5500]/40 hover:text-[#111111]"
            }`}
          >
            <ChadsLogo
              variant="mark"
              size="xs"
              tone={isBrand || isDark ? "dark" : "light"}
            />
            <span>Tarjeta digital creada con Chads</span>
            <span className="inline-flex items-center gap-0.5 text-[#FF5500]">
              ¡Crea la tuya!
              <ArrowRight className="h-3 w-3" />
            </span>
          </a>
        </footer>
      </main>

      {/* QR Modal */}
      {showQrModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-polaris-border bg-white p-5 text-polaris-ink shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-polaris-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  Escanea para abrir mi perfil
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  {data.displayName}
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
              url={data.publicUrl}
              handle={data.handle}
              accentColor={accent}
              compact
            />
          </div>
        </div>
      ) : null}

      {/* Lead Capture Modal */}
      {showLeadModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-polaris-border bg-white p-5 text-polaris-ink shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-polaris-border pb-3">
              <h2 className="text-sm font-semibold text-polaris-ink">
                Comparte tus datos con {data.displayName}
              </h2>
              <button
                type="button"
                onClick={() => setShowLeadModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="space-y-3 py-5 text-center">
                <CheckCircle2 className="mx-auto h-9 w-9 text-polaris-successInk" />
                <p className="text-sm font-semibold text-polaris-ink">
                  ¡Datos enviados correctamente!
                </p>
                <p className="text-xs text-polaris-muted">
                  {data.displayName} ya recibió tu contacto para dar seguimiento.
                </p>
                <button
                  type="button"
                  onClick={() => setShowLeadModal(false)}
                  className="rounded-xl bg-polaris-ink px-4 py-2 text-xs font-semibold text-white"
                >
                  Listo
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitLead} className="space-y-3">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Tu nombre completo *"
                  className="w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Tu WhatsApp o teléfono"
                  className="w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Tu correo electrónico"
                  className="w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink"
                />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Empresa (opcional)"
                  className="w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink"
                />
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="¿En qué te puedo ayudar?"
                  className="w-full rounded-xl border border-polaris-borderStrong px-3 py-2 text-base text-polaris-ink"
                />
                {error ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ backgroundColor: accent }}
                >
                  {submitting ? "Enviando..." : "Enviar mis datos"}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {showBookingModal && data.bookingEnabled && data.bookingConfig ? (
        <ProfileBookingModal
          open={showBookingModal}
          onClose={() => setShowBookingModal(false)}
          handle={data.handle}
          isDemo={data.isDemo}
          hostName={data.displayName}
          companyName={data.companyName}
          hostWhatsapp={data.whatsapp ?? data.phone}
          accentColor={accent}
          config={data.bookingConfig}
        />
      ) : null}

      {showConciergeModal && data.aiConciergeEnabled ? (
        <ProfileConciergeDrawer
          open={showConciergeModal}
          onClose={() => setShowConciergeModal(false)}
          handle={data.handle}
          hostName={data.displayName}
          accentColor={accent}
          canCaptureLead={data.canCaptureLead}
          bookingEnabled={Boolean(data.bookingEnabled && data.bookingConfig)}
          whatsappHref={waDigits ? `https://wa.me/${waDigits}` : null}
          onOpenLead={() => setShowLeadModal(true)}
          onOpenBooking={() => setShowBookingModal(true)}
        />
      ) : null}
    </div>
  );
}
