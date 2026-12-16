"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Info,
  Nfc,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
  TrendingUp,
  Users,
  Wallet,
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

  // Commercial card reads history state & filters (card, store, staff, search)
  const [taps, setTaps] = useState<TapLogEntry[]>(initialSnapshot.recentTaps);
  const [refreshingTaps, setRefreshingTaps] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [logTagFilter, setLogTagFilter] = useState("all");
  const [logStoreFilter, setLogStoreFilter] = useState("all");
  const [logStaffFilter, setLogStaffFilter] = useState("all");

  const idOrigin = `https://${initialSnapshot.idDomain}`;
  const { kpis, org } = initialSnapshot;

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
      headerTitle="Atribución Omni Chad"
      headerMeta={`Ventana ${org.attributionWindowDays}d · Comisión ${(org.commissionRate * 100).toFixed(0)}%`}
      headerStatus={initialSnapshot.mode === "live" ? "Activo" : "Demo"}
    >
      {!hasPlanFeature(org.planTier, "omniPhygital") ? (
        <div className="rounded-2xl border border-polaris-border bg-white p-8 text-center shadow-polaris">
          <h1 className="text-lg font-semibold text-polaris-ink">
            Omni Chad — Atribución Phygital Omnicanal
          </h1>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-polaris-muted">
            Tu plan actual no incluye atribución de órdenes Tiendanube/Shopify ni
            la consola técnica <code className="font-mono">$ chads dev</code>.
            Puedes usar tus herramientas activas desde la barra lateral o
            actualizar a Omni Chad cuando lo necesites.
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Link
              href="/dashboard/profile"
              className="rounded-lg border border-polaris-borderStrong bg-white px-4 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
            >
              Ir a Mi Perfil Digital
            </Link>
            <Link
              href="/dashboard/plans"
              className="rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover"
            >
              Ver plan Omni Chad
            </Link>
          </div>
        </div>
      ) : (
      <div className="space-y-6">
        {/* Page Header */}
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
            Omni Chad · Atribución en tiempo real
          </p>
          <h1 className="mt-1 text-[26px] font-black tracking-[-0.03em] text-[#111111]">
            Atribución Phygital · {org.name}
          </h1>
          <p className="mt-1 text-[14px] text-slate-600">
            Mide ingresos online atribuidos por tienda física, tarjeta NFC y
            vendedor en Tiendanube y Shopify.
          </p>
        </div>

        {/* ACCIONES RÁPIDAS Strip */}
        <section className="space-y-2.5">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
            Acciones rápidas
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/dashboard/cards"
              className="flex items-center gap-3 rounded-2xl bg-[#111111] px-4 py-3 text-left text-white shadow-[0_12px_28px_-12px_rgba(17,17,17,0.45)] transition-colors hover:bg-black"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#FF5500]">
                <Terminal className="h-4 w-4" />
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-white">
                Abrir $ chads dev
                <ArrowUpRight className="h-3.5 w-3.5 text-[#FF5500]" />
              </span>
            </Link>

            <a
              href={`${idOrigin}/t/${initialSnapshot.rows[0]?.tagCode ?? "CHD-1001"}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-4 py-3 text-left shadow-polaris transition-colors hover:border-polaris-borderStrong"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-polaris-ink">
                <Nfc className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-polaris-ink">
                Simular tap en tienda ↗
              </span>
            </a>

            <Link
              href="/dashboard/cards?tab=logs"
              className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-4 py-3 text-left shadow-polaris transition-colors hover:border-polaris-borderStrong"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-polaris-ink">
                <Activity className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-polaris-ink">
                Logs técnicos NFC
              </span>
            </Link>

            <Link
              href="/dashboard/settings"
              className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-4 py-3 text-left shadow-polaris transition-colors hover:border-polaris-borderStrong"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-polaris-ink">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-polaris-ink">
                Webhooks & Pixel
              </span>
            </Link>
          </div>
        </section>

        {/* Subtle Callout pointing to $ chads dev */}
        <div className="hidden items-start gap-3 rounded-2xl border border-polaris-infoBorder bg-polaris-infoBg px-4 py-3.5 text-xs text-polaris-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-polaris-infoInk" />
          <div className="space-y-1">
            <p className="font-semibold text-polaris-ink">
              Configura y prueba tus tarjetas NFC en tu Chads Dev Studio
            </p>
            <p className="leading-relaxed text-polaris-muted">
              Los reportes ejecutivos, historial comercial y configuración general
              viven en este portal. Para editar chips NFC, revisar logs técnicos
              de antifraude o copiar el pixel,{" "}
              <Link
                href="/dashboard/cards"
                className="font-medium text-polaris-infoInk underline decoration-polaris-infoInk/40 underline-offset-2 hover:decoration-polaris-infoInk"
              >
                abrir $ chads dev
              </Link>
              .
            </p>
          </div>
        </div>

        {/* 4 Executive KPI Cards */}
        <section data-tour="omni-kpis" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-polaris-border bg-polaris-surface p-4 shadow-polaris">
            <div className="flex items-center justify-between text-polaris-muted">
              <span className="text-xs font-medium">Total Taps Físicos</span>
              <Activity className="h-4 w-4 text-chads-accent" />
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-polaris-ink">
              {kpis.totalTaps.toLocaleString("es-MX")}
            </p>
            <p className="mt-1.5 flex items-center gap-1 text-[11px] text-polaris-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-polaris-successInk" />
              {kpis.verifiedRatePct}% chips verificados ({kpis.verifiedTaps})
            </p>
          </div>

          <div className="rounded-xl border border-polaris-border bg-polaris-surface p-4 shadow-polaris">
            <div className="flex items-center justify-between text-polaris-muted">
              <span className="text-xs font-medium">Match Rate</span>
              <Users className="h-4 w-4 text-chads-accent" />
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-polaris-ink">
              {kpis.matchRatePct}%
            </p>
            <p className="mt-1.5 text-[11px] text-polaris-muted">
              {kpis.capturedIdentities} identidades (WA{" "}
              {kpis.identityBreakdown.whatsappBridge} · Form{" "}
              {kpis.identityBreakdown.webForm} · Pixel{" "}
              {kpis.identityBreakdown.checkoutPixel})
            </p>
          </div>

          <div className="rounded-xl border border-polaris-border bg-polaris-surface p-4 shadow-polaris">
            <div className="flex items-center justify-between text-polaris-muted">
              <span className="text-xs font-medium">Ventas Atribuidas</span>
              <Wallet className="h-4 w-4 text-chads-accent" />
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-polaris-ink">
              {formatMxn(kpis.attributedRevenueMxn)}
            </p>
            <p className="mt-1.5 text-[11px] text-polaris-muted">
              {kpis.totalConversions} órdenes · promedio{" "}
              {kpis.avgTimeToConvertHours}h a compra
            </p>
          </div>

          <div className="rounded-xl border border-polaris-border bg-polaris-surface p-4 shadow-polaris">
            <div className="flex items-center justify-between text-polaris-muted">
              <span className="text-xs font-medium">ROI Phygital</span>
              <TrendingUp className="h-4 w-4 text-chads-accent" />
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-polaris-ink">
              {kpis.phygitalRoiMultiple}x
            </p>
            <p className="mt-1.5 text-[11px] text-polaris-muted">
              Comisiones: {formatMxnExact(kpis.totalStaffCommissionMxn)}
            </p>
          </div>
        </section>

        {/* Quick Jump Cards */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-polaris-border bg-polaris-surface p-5 shadow-polaris">
            <h2 className="text-sm font-semibold text-polaris-ink">
              Estudio técnico de Tarjetas NFC
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-polaris-muted">
              Crea tarjetas NFC, cambia el cupón o cajero sin regrabar chips
              físicos e inspecciona logs técnicos con verificación antifraude.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/dashboard/cards"
                className="inline-flex items-center gap-2 rounded-lg bg-[#161616] px-3.5 py-2 font-mono text-xs font-medium text-white transition-colors hover:bg-black"
              >
                <Terminal className="h-3.5 w-3.5 text-chads-accent" />
                Abrir $ chads dev
                <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
              </Link>
              <Link
                href="/dashboard/cards?tab=logs"
                className="inline-flex items-center gap-1.5 rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
              >
                Ver log técnico
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-polaris-border bg-polaris-surface p-5 shadow-polaris">
            <h2 className="text-sm font-semibold text-polaris-ink">
              Branding al cliente y Webhooks
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-polaris-muted">
              Personaliza el color y logo de{" "}
              <span className="font-mono text-polaris-ink">
                {initialSnapshot.idDomain}/claim
              </span>
              , ajusta tu tasa de comisión y prueba tu conexión HMAC con Shopify
              o Tiendanube.
            </p>
            <div className="mt-4">
              <Link
                href="/dashboard/settings"
                className="inline-flex items-center gap-1.5 rounded-lg border border-polaris-borderStrong bg-white px-3.5 py-2 text-xs font-medium text-polaris-ink shadow-sm transition-colors hover:bg-polaris-canvas"
              >
                Gestionar configuración
              </Link>
            </div>
          </div>
        </section>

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
