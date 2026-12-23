"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Contact2,
  Copy,
  CreditCard,
  Nfc,
  RefreshCw,
  Search,
  Sparkles,
  Terminal,
  UserCircle2,
  Users,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import { hasPlanFeature } from "@/lib/plans/entitlements";
import type { DashboardSnapshot, TapLogEntry } from "@/lib/dashboard/data";
import type { FlowMode, IdentitySource } from "@/lib/types/database";

const FLOW_LABELS: Record<FlowMode, string> = {
  incentive_whatsapp: "WhatsApp Bridge",
  incentive_form: "Form Incentivo",
  direct_redirect: "Redirect Directo",
};

const SOURCE_LABELS: Record<IdentitySource, string> = {
  whatsapp_bridge: "WhatsApp",
  web_form: "Formulario",
  checkout_pixel: "Checkout Pixel",
};

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatMxnExact(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function DashboardClient({
  initialSnapshot,
}: {
  initialSnapshot: DashboardSnapshot;
}) {
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showTechBar, setShowTechBar] = useState(false);

  // Commercial card reads history state & filters (card, store, staff, search)
  const [taps, setTaps] = useState<TapLogEntry[]>(initialSnapshot.recentTaps);
  const [refreshingTaps, setRefreshingTaps] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [logTagFilter, setLogTagFilter] = useState("all");
  const [logStoreFilter, setLogStoreFilter] = useState("all");
  const [logStaffFilter, setLogStaffFilter] = useState("all");

  const idOrigin = `https://${initialSnapshot.idDomain}`;
  const { kpis, org, profileSummary } = initialSnapshot;
  const profileHandle = profileSummary?.handle ?? org.slug;
  const profilePublicUrl = `${idOrigin}/u/${profileHandle}`;
  const profileInitials =
    (profileSummary?.displayName || org.name)
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "CH";

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return initialSnapshot.rows;
    return initialSnapshot.rows.filter(
      (r) =>
        r.tagCode.toLowerCase().includes(q) ||
        r.storeName.toLowerCase().includes(q) ||
        (r.staffName ?? "").toLowerCase().includes(q) ||
        (r.storeCity ?? "").toLowerCase().includes(q)
    );
  }, [initialSnapshot.rows, search]);

  const tagOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of initialSnapshot.rows) set.add(r.tagCode);
    for (const t of taps) set.add(t.tagCode);
    return Array.from(set).sort();
  }, [initialSnapshot.rows, taps]);

  const staffOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of initialSnapshot.rows) {
      if (r.staffName) set.add(r.staffName);
    }
    for (const t of taps) {
      if (t.staffName) set.add(t.staffName);
    }
    return Array.from(set).sort();
  }, [initialSnapshot.rows, taps]);

  const filteredTaps = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return taps.filter((tap) => {
      if (logTagFilter !== "all" && tap.tagCode !== logTagFilter) return false;
      if (logStoreFilter !== "all" && tap.storeId !== logStoreFilter) return false;
      if (logStaffFilter !== "all" && (tap.staffName ?? "") !== logStaffFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tap.tagCode.toLowerCase().includes(q) ||
        tap.storeName.toLowerCase().includes(q) ||
        (tap.staffName ?? "").toLowerCase().includes(q) ||
        (tap.identityContact ?? "").toLowerCase().includes(q) ||
        (tap.attributedOrderId ?? "").toLowerCase().includes(q)
      );
    });
  }, [taps, logSearch, logTagFilter, logStoreFilter, logStaffFilter]);

  async function refreshTaps() {
    if (initialSnapshot.mode === "demo") return;
    setRefreshingTaps(true);
    try {
      const res = await fetch(`/api/taps?org=${encodeURIComponent(org.slug)}`, {
        cache: "no-store",
      });
      const payload = (await res.json().catch(() => null)) as {
        taps?: TapLogEntry[];
      } | null;
      if (res.ok && payload?.taps) {
        setTaps(payload.taps);
      }
    } finally {
      setRefreshingTaps(false);
    }
  }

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

  return (
    <PolarisShell
      activeNav="overview"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={initialSnapshot.userEmail}
      mode={initialSnapshot.mode}
      searchValue={search}
      onSearchChange={setSearch}
      headerTitle={
        hasPlanFeature(org.planTier, "omniPhygital")
          ? "Atribución Enterprise"
          : "Inicio"
      }
      headerMeta={
        hasPlanFeature(org.planTier, "omniPhygital")
          ? `Ventana ${org.attributionWindowDays}d · Comisión ${(org.commissionRate * 100).toFixed(0)}%`
          : org.name
      }
      headerStatus={initialSnapshot.mode === "live" ? "Activo" : "Demo"}
    >
      {!hasPlanFeature(org.planTier, "omniPhygital") ? (
        <div className="space-y-4">
          {/* Header Row */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Inicio ·{" "}
                {org.planTier === "free"
                  ? "Chad Free (Sin costo)"
                  : org.planTier === "solo"
                    ? "Chad Solo"
                    : "Chad Teams"}
              </p>
              <h1 className="mt-0.5 text-[26px] font-black tracking-[-0.025em] text-[#111111]">
                Mi Resumen
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText("profile-link", profilePublicUrl)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[12.5px] font-bold text-[#111111] transition-colors hover:bg-slate-50"
              >
                {copiedId === "profile-link" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Liga copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copiar liga</span>
                  </>
                )}
              </button>
              <a
                href={profilePublicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(255,85,0,0.6)] transition-colors hover:bg-[#C2410C]"
              >
                <span>Ver perfil</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Plan-Specific KPIs */}
          {org.planTier === "free" ? (
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#FF5500]/40 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF5500]" />
                  Vistas y escaneos QR
                </p>
                <p className="mt-1.5 text-[26px] font-black tracking-tight text-[#111111]">
                  {(profileSummary?.viewsCount ?? 0).toLocaleString("es-MX")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Contactos guardados
                </p>
                <p className="mt-1.5 text-[26px] font-black tracking-tight text-[#111111]">
                  {(profileSummary?.vcardDownloadsCount ?? 0).toLocaleString("es-MX")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Tu plan actual
                </p>
                <p className="mt-1.5 flex items-center gap-2 text-[22px] font-black tracking-tight text-[#111111]">
                  <span>Chad Free</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-black text-emerald-700">
                    GRATIS
                  </span>
                </p>
              </div>
            </section>
          ) : (
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#FF5500]/40 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF5500]" />
                  Vistas del perfil
                </p>
                <p className="mt-1.5 text-[26px] font-black tracking-tight text-[#111111]">
                  {(profileSummary?.viewsCount ?? 0).toLocaleString("es-MX")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  Escaneos de tarjetas
                </p>
                <p className="mt-1.5 text-[26px] font-black tracking-tight text-[#111111]">
                  {kpis.totalTaps.toLocaleString("es-MX")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Contactos en CRM
                </p>
                <p className="mt-1.5 text-[26px] font-black tracking-tight text-[#111111]">
                  {(profileSummary?.leadsCount ?? 0).toLocaleString("es-MX")}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                  Tarjetas activas
                </p>
                <p className="mt-1.5 text-[26px] font-black tracking-tight text-[#111111]">
                  {(profileSummary?.activeCardsCount ?? 0).toLocaleString("es-MX")}
                </p>
              </div>
            </section>
          )}

          {/* Main Single-Fold 2-Column Row: Profile Card + Contextual Growth Card */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left (7 cols): Active Profile & Quick Actions */}
            <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_10px_rgba(15,23,42,0.03)] lg:col-span-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[14px] font-black text-[#111111]">
                    Tu Perfil Digital
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Publicado
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-4 rounded-2xl border border-slate-100 bg-[#F8FAFC] p-4">
                  {profileSummary?.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={profileSummary.avatarUrl}
                      alt={profileSummary.displayName}
                      className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white shadow-xs"
                    />
                  ) : (
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-base font-black text-white shadow-xs"
                      style={{
                        backgroundColor: profileSummary?.accentColor || "#FF5500",
                      }}
                    >
                      {profileInitials}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-black text-[#111111]">
                      {profileSummary?.displayName ?? org.name}
                    </p>
                    <p className="truncate text-[12.5px] text-slate-500">
                      {[profileSummary?.jobTitle, profileSummary?.companyName]
                        .filter(Boolean)
                        .join(" · ") || "Configura tu puesto y empresa en Mi Perfil"}
                    </p>
                    <p className="mt-1 truncate font-mono text-[11.5px] font-semibold text-[#FF5500]">
                      {initialSnapshot.idDomain}/u/{profileHandle}
                    </p>
                  </div>
                </div>
              </div>

              {/* Plan-relevant Quick Links */}
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Link
                  href="/dashboard/profile"
                  className="inline-flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#111111] transition-colors hover:border-[#FF5500] hover:bg-[#FFF5F0]/40"
                >
                  <span className="inline-flex items-center gap-2">
                    <UserCircle2 className="h-4 w-4 text-[#FF5500]" />
                    Editar Mi Perfil
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>

                <Link
                  href="/dashboard/assistant"
                  className="inline-flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#111111] transition-colors hover:border-[#FF5500] hover:bg-[#FFF5F0]/40"
                >
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#FF5500]" />
                    Agente Chads (IA)
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                </Link>

                {org.planTier !== "free" ? (
                  <>
                    <Link
                      href="/dashboard/my-card"
                      className="inline-flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#111111] transition-colors hover:border-[#FF5500] hover:bg-[#FFF5F0]/40"
                    >
                      <span className="inline-flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-[#FF5500]" />
                        Mis Tarjetas
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </Link>

                    <Link
                      href={
                        org.planTier === "teams"
                          ? "/dashboard/team"
                          : "/dashboard/crm"
                      }
                      className="inline-flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#111111] transition-colors hover:border-[#FF5500] hover:bg-[#FFF5F0]/40"
                    >
                      <span className="inline-flex items-center gap-2">
                        {org.planTier === "teams" ? (
                          <Users className="h-4 w-4 text-[#FF5500]" />
                        ) : (
                          <Contact2 className="h-4 w-4 text-[#FF5500]" />
                        )}
                        {org.planTier === "teams"
                          ? "Panel de Equipo"
                          : "Contactos CRM"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </Link>
                  </>
                ) : null}
              </div>
            </section>

            {/* Right (5 cols): Contextual Growth Card */}
            <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-[#111111] p-5 text-white shadow-lg lg:col-span-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#FF5500]/25 blur-3xl"
              />

              <div className="relative">
                {org.planTier === "free" ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5500]/20 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-[#FF7A33]">
                      <Sparkles className="h-3 w-3" />
                      Crece tu cuenta
                    </span>
                    <h2 className="mt-2.5 text-[20px] font-black leading-tight tracking-tight text-white">
                      Pasa a Chad Solo
                    </h2>
                    <p className="mt-1 text-[13px] font-bold text-[#FF7A33]">
                      $99 MXN / mes · o $990/año (2 meses gratis)
                    </p>
                    <ul className="mt-3.5 space-y-2 text-[12.5px] text-zinc-200">
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          <strong>Sin reimprimir tarjetas jamás:</strong> tarjeta física ($499 pago único) con el 1er mes incluido.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          <strong>CRM con tus registros en Chads</strong> para dar seguimiento a cada prospecto.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          <strong>Captura con IA (50 escaneos/mes)</strong> tomando foto a tarjetas de presentación.
                        </span>
                      </li>
                    </ul>
                  </>
                ) : org.planTier === "solo" ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5500]/20 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-[#FF7A33]">
                      <Users className="h-3 w-3" />
                      Para equipos y eventos
                    </span>
                    <h2 className="mt-2.5 text-[20px] font-black leading-tight tracking-tight text-white">
                      Crece a Chad Teams
                    </h2>
                    <p className="mt-1 text-[13px] font-bold text-[#FF7A33]">
                      $890 MXN / mes · o $8,900/año (2 meses gratis)
                    </p>
                    <ul className="mt-3.5 space-y-2 text-[12.5px] text-zinc-200">
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          Preparamos tu operación con diseño para Expos, Restaurantes, Ventas en mostrador o networking.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          Reasigna tarjetas en 1 clic si cambia un vendedor y comparte el CRM con tu equipo.
                        </span>
                      </li>
                    </ul>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-zinc-200">
                      A la medida
                    </span>
                    <h2 className="mt-2.5 text-[20px] font-black leading-tight tracking-tight text-white">
                      Chads Enterprise
                    </h2>
                    <p className="mt-1 text-[12.5px] text-zinc-300">
                      Para cadenas, +50 tarjetas o marcas con tienda física y Shopify / Tiendanube.
                    </p>
                    <ul className="mt-3.5 space-y-2 text-[12.5px] text-zinc-200">
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          Atribución de ventas online por sucursal y vendedor.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                        <span>
                          Implementación llave en mano y acompañamiento dedicado.
                        </span>
                      </li>
                    </ul>
                  </>
                )}
              </div>

              <div className="relative mt-5 flex flex-wrap items-center gap-2">
                <Link
                  href={
                    org.planTier === "free"
                      ? "/store?plan=solo"
                      : org.planTier === "solo"
                        ? "/store?plan=teams"
                        : "/contact"
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
                >
                  <span>
                    {org.planTier === "free"
                      ? "Crecer a Chad Solo"
                      : org.planTier === "solo"
                        ? "Crecer a Chad Teams"
                        : "Cotizar con asesor"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/precios"
                  className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-white/10"
                >
                  Ver planes
                </Link>
              </div>
            </section>
          </div>
        </div>
      ) : (
      <div className="space-y-4">
        {/* Row 1: Clean Eyebrow + H1 + 2 Right Buttons */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Resumen Enterprise · Ventana {org.attributionWindowDays}d · Comisión{" "}
              {(org.commissionRate * 100).toFixed(0)}%
            </p>
            <h1 className="mt-0.5 text-[26px] font-black tracking-[-0.025em] text-[#111111]">
              Resumen
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`${idOrigin}/t/${initialSnapshot.rows[0]?.tagCode ?? "CHD-1001"}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <Nfc className="h-3.5 w-3.5 text-[#FF5500]" />
              Simular tap
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </a>

            <Link
              href="/dashboard/cards"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-4 py-2 font-mono text-xs font-bold text-white shadow-xs transition-colors hover:bg-black"
            >
              <Terminal className="h-3.5 w-3.5 text-[#FF5500]" />
              $ chads dev
            </Link>
          </div>
        </div>

        {/* Row 2: Clean 4-Card 2-Line KPI Strip */}
        <section
          data-tour="omni-kpis"
          className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
        >
          <div className="rounded-2xl border border-[#FF5500] bg-white px-4 py-3.5 ring-1 ring-[#FF5500]/15">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#FF5500]">
              <span className="h-2 w-2 rounded-full bg-[#FF5500]" />
              Taps físicos
            </p>
            <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
              {kpis.totalTaps.toLocaleString("es-MX")}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-sky-500" />
              Match Rate
            </p>
            <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
              {kpis.matchRatePct}%
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Ventas atribuidas
            </p>
            <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
              {formatMxn(kpis.attributedRevenueMxn)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5">
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              ROI Phygital
            </p>
            <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
              {kpis.phygitalRoiMultiple}x
            </p>
          </div>
        </section>

        {/* Row 3: Collapsed 1-Line Technical & Commissions Bar */}
        <div className="rounded-2xl border border-slate-200/80 bg-white">
          <button
            type="button"
            onClick={() => setShowTechBar((prev) => !prev)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-[13px] transition-colors hover:bg-slate-50/70"
          >
            <span className="flex flex-wrap items-center gap-2 font-bold text-[#111111]">
              <span>
                Webhooks, logs NFC y comisiones (
                {formatMxnExact(kpis.totalStaffCommissionMxn)})
              </span>
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {showTechBar ? "Ocultar" : "Mostrar"}
            </span>
          </button>

          {showTechBar ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Verificados:{" "}
                  <strong className="text-[#111111]">
                    {kpis.verifiedRatePct}% ({kpis.verifiedTaps})
                  </strong>
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  Identidades:{" "}
                  <strong className="text-[#111111]">
                    {kpis.capturedIdentities}
                  </strong>
                </span>
                <span className="text-slate-300">·</span>
                <span>
                  Órdenes:{" "}
                  <strong className="text-[#111111]">
                    {kpis.totalConversions}
                  </strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/dashboard/cards?tab=logs"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-[#111111] hover:border-slate-300"
                >
                  Logs técnicos NFC
                </Link>
                <Link
                  href="/dashboard/settings"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-[#111111] hover:border-slate-300"
                >
                  Webhooks &amp; Pixel
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        {/* Commercial Card Reads History (Shopify Partners "Historial más reciente" style) */}
        <section
          id="lecturas"
          className="scroll-mt-20 rounded-xl border border-polaris-border bg-polaris-surface shadow-polaris"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-polaris-border px-5 py-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-chads-accent" />
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  Historial comercial de lecturas de tarjetas
                </h2>
                <p className="text-xs text-polaris-muted">
                  Actividad en piso de venta filtrable por tarjeta, sucursal y
                  vendedor ({filteredTaps.length} de {taps.length} lecturas).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshTaps}
                disabled={refreshingTaps}
                className="inline-flex items-center gap-1.5 rounded-lg border border-polaris-border bg-white px-2.5 py-1.5 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-polaris-muted ${
                    refreshingTaps ? "animate-spin" : ""
                  }`}
                />
                Actualizar
              </button>
              <Link
                href="/dashboard/cards?tab=logs"
                className="inline-flex items-center gap-1 rounded-lg bg-[#161616] px-2.5 py-1.5 font-mono text-[11px] font-medium text-white hover:bg-black"
              >
                Log Dev →
              </Link>
            </div>
          </div>

          {/* Commercial Filter Bar: Search + Tarjeta + Sucursal + Vendedor */}
          <div className="grid gap-2.5 border-b border-polaris-border bg-polaris-canvas/50 px-5 py-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-polaris-subtle" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Buscar contacto, orden o código..."
                className="w-full rounded-lg border border-polaris-borderStrong bg-white py-1.5 pl-8 pr-2.5 text-xs text-polaris-ink placeholder:text-polaris-subtle focus:border-chads-accent focus:outline-none"
              />
            </div>

            <select
              value={logTagFilter}
              onChange={(e) => setLogTagFilter(e.target.value)}
              aria-label="Filtrar por tarjeta"
              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
            >
              <option value="all">Todas las tarjetas</option>
              {tagOptions.map((code) => (
                <option key={code} value={code}>
                  Tarjeta: {code}
                </option>
              ))}
            </select>

            <select
              value={logStoreFilter}
              onChange={(e) => setLogStoreFilter(e.target.value)}
              aria-label="Filtrar por sucursal"
              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
            >
              <option value="all">Todas las sucursales</option>
              {initialSnapshot.stores.map((s) => (
                <option key={s.id} value={s.id}>
                  Sucursal: {s.name}
                </option>
              ))}
            </select>

            <select
              value={logStaffFilter}
              onChange={(e) => setLogStaffFilter(e.target.value)}
              aria-label="Filtrar por vendedor"
              className="w-full rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
            >
              <option value="all">Todos los vendedores</option>
              {staffOptions.map((staff) => (
                <option key={staff} value={staff}>
                  Vendedor: {staff}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-polaris-border bg-polaris-canvas/40 text-[11px] font-medium text-polaris-muted">
                  <th className="px-5 py-2.5 font-medium">Fecha</th>
                  <th className="px-4 py-2.5 font-medium">Tarjeta / Sucursal</th>
                  <th className="px-4 py-2.5 font-medium">Vendedor</th>
                  <th className="px-4 py-2.5 font-medium">Resultado</th>
                  <th className="px-5 py-2.5 font-medium">Detalle comercial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-polaris-border">
                {filteredTaps.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-xs text-polaris-muted"
                    >
                      Sin lecturas registradas para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredTaps.slice(0, 25).map((tap) => (
                    <tr
                      key={tap.tapId}
                      className="transition-colors hover:bg-polaris-surfaceHover"
                    >
                      <td className="whitespace-nowrap px-5 py-3 text-polaris-muted">
                        {formatDateTime(tap.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href="/dashboard/cards?tab=logs"
                          className="font-mono font-semibold text-polaris-infoInk hover:underline"
                        >
                          {tap.tagCode}
                        </Link>
                        <span className="ml-2 text-polaris-ink">
                          {tap.storeName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-polaris-ink">
                        {tap.staffName ?? (
                          <span className="text-polaris-subtle">Sin asignar</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {tap.attributedTotalMxn !== null ? (
                          <span className="inline-flex items-center rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-successInk">
                            Venta · {formatMxn(tap.attributedTotalMxn)}
                          </span>
                        ) : tap.identitySource ? (
                          <span className="inline-flex items-center rounded-full bg-polaris-infoBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-infoInk">
                            Contacto · {SOURCE_LABELS[tap.identitySource]}
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-polaris-canvas px-2.5 py-0.5 text-[11px] font-medium text-polaris-muted ring-1 ring-polaris-border">
                            Solo escaneo
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-polaris-muted">
                        {tap.attributedOrderId ? (
                          <span>
                            Orden{" "}
                            <span className="font-mono text-polaris-ink">
                              {tap.attributedOrderId}
                            </span>
                            {tap.staffCommissionMxn
                              ? ` · Comisión ${formatMxnExact(tap.staffCommissionMxn)}`
                              : ""}
                          </span>
                        ) : tap.identityContact ? (
                          <span className="font-mono text-polaris-ink">
                            {tap.identityContact}
                          </span>
                        ) : (
                          <span>Dispositivo {tap.deviceOs.toUpperCase()}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Aggregated Performance Table by Store / Staff / Tag */}
        <section className="rounded-xl border border-polaris-border bg-polaris-surface shadow-polaris">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-polaris-border px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-polaris-ink">
                Rendimiento acumulado por Sucursal y Cajero / Tag
              </h2>
              <p className="mt-0.5 text-xs text-polaris-muted">
                Totales de atribución omnicanal y comisiones generadas por punto
                de contacto NFC.
              </p>
            </div>
            <Link
              href="/dashboard/cards"
              className="inline-flex items-center gap-1.5 rounded-lg border border-polaris-border bg-polaris-canvas px-3 py-1.5 text-xs font-medium text-polaris-ink hover:border-polaris-borderStrong"
            >
              <Nfc className="h-3.5 w-3.5 text-chads-accent" />
              Administrar {initialSnapshot.rows.length} tarjetas
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                  <th className="px-5 py-3 font-medium">Tag / Sucursal</th>
                  <th className="px-4 py-3 font-medium">Cajero / Flujo</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 text-right font-medium">Taps</th>
                  <th className="px-4 py-3 text-right font-medium">Conv.</th>
                  <th className="px-4 py-3 text-right font-medium">Ventas</th>
                  <th className="px-4 py-3 text-right font-medium">Comisión</th>
                  <th className="px-5 py-3 text-right font-medium">URL NFC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-polaris-border">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-10 text-center text-xs text-polaris-muted"
                    >
                      No hay tarjetas NFC que coincidan.{" "}
                      <Link
                        href="/dashboard/cards"
                        className="font-medium text-polaris-infoInk underline"
                      >
                        Crear tarjeta en $ chads dev
                      </Link>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => {
                    const nfcUrl = `${idOrigin}/t/${row.tagCode}`;
                    const isCopied = copiedId === row.tagId;
                    return (
                      <tr
                        key={row.tagId}
                        className="transition-colors hover:bg-polaris-surfaceHover"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            href="/dashboard/cards"
                            className="font-mono text-xs font-semibold text-polaris-infoInk hover:underline"
                          >
                            {row.tagCode}
                          </Link>
                          <div className="mt-0.5 text-xs text-polaris-ink">
                            {row.storeName}
                            {row.storeCity ? (
                              <span className="text-polaris-subtle">
                                {" "}
                                · {row.storeCity}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-polaris-ink">
                            {row.staffName ?? "Sin asignar"}
                          </div>
                          <div className="text-[11px] text-polaris-muted">
                            {FLOW_LABELS[row.flowMode]}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {row.isActive ? (
                            <span className="inline-flex items-center rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-successInk">
                              Activo
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-polaris-warnBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-warnInk">
                              Pausado
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-polaris-ink">
                          {row.taps}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-polaris-ink">
                          {row.conversions}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-polaris-ink">
                          {formatMxn(row.attributedRevenueMxn)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-medium text-chads-accent">
                          {formatMxnExact(row.staffCommissionMxn)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => copyText(row.tagId, nfcUrl)}
                            className="inline-flex items-center gap-1 rounded-lg border border-polaris-border bg-white px-2.5 py-1 font-mono text-[11px] text-polaris-ink transition-colors hover:bg-polaris-canvas"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3 w-3 text-polaris-successInk" />
                                Copiada
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3 text-polaris-muted" />
                                Copiar
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      )}
    </PolarisShell>
  );
}
