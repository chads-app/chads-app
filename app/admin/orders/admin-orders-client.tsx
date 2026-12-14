"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Link2,
  Loader2,
  MessageCircle,
  Nfc,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  X,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import type { CartOrderItem } from "@/lib/commerce/catalog";
import type { ShippingAddressInput } from "@/lib/commerce/envia";
import type { PlanTier } from "@/lib/plans/entitlements";
import type {
  DemoSalesLinkRow,
  SalesRepRow,
  StoreFulfillmentStatus,
  StoreOrderRow,
} from "@/lib/types/database";

const FULFILLMENT_META: Record<
  StoreFulfillmentStatus,
  { label: string; badgeClass: string }
> = {
  pending_payment: {
    label: "Pago pendiente",
    badgeClass: "bg-polaris-warnBg text-polaris-warnInk",
  },
  to_encode: {
    label: "Por grabar NFC",
    badgeClass: "bg-polaris-peachBg text-[#C2410C]",
  },
  encoded: {
    label: "Grabado · Listo envío",
    badgeClass: "bg-polaris-infoBg text-polaris-infoInk",
  },
  shipped: {
    label: "Enviado (Envia)",
    badgeClass: "bg-polaris-successBg text-polaris-successInk",
  },
  delivered: {
    label: "Entregado",
    badgeClass: "bg-polaris-successBg text-polaris-successInk",
  },
  cancelled: {
    label: "Cancelado",
    badgeClass: "bg-[#F3F4F6] text-polaris-muted",
  },
};

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDateTime(iso: string): string {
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

interface AdminOrdersClientProps {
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
  hasEnviaKey: boolean;
  hasEcartKey: boolean;
  initialOrders: StoreOrderRow[];
  initialSalesLinks?: DemoSalesLinkRow[];
  initialSalesReps?: SalesRepRow[];
}

export function AdminOrdersClient({
  org,
  userEmail,
  mode,
  idDomain,
  hasEnviaKey,
  hasEcartKey,
  initialOrders,
  initialSalesLinks = [],
  initialSalesReps = [],
}: AdminOrdersClientProps) {
  const [orders, setOrders] = useState<StoreOrderRow[]>(initialOrders);
  const [salesLinks] = useState<DemoSalesLinkRow[]>(initialSalesLinks);
  const [salesReps] = useState<SalesRepRow[]>(initialSalesReps);
  const [salesFilter, setSalesFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | StoreFulfillmentStatus
  >("all");
  const [search, setSearch] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Drawer action states
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [drawerFeedback, setDrawerFeedback] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [selectedCarrier, setSelectedCarrier] = useState("estafeta");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const salesSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        salesId: string;
        repName: string | null;
        repEmail: string | null;
        linksSent: number;
        ordersCount: number;
        paidRevenueMxn: number;
        totalOrderValueMxn: number;
      }
    >();

    // Seed official numeric sales_reps directory first (#1 erik@chads.mx, #2 jean.ayala@chads.mx, ...)
    for (const rep of salesReps) {
      const key = String(rep.sales_id);
      map.set(key, {
        salesId: key,
        repName: rep.full_name,
        repEmail: rep.email,
        linksSent: 0,
        ordersCount: 0,
        paidRevenueMxn: 0,
        totalOrderValueMxn: 0,
      });
    }

    for (const link of salesLinks) {
      const key = link.sales_id;
      const cur = map.get(key) ?? {
        salesId: key,
        repName: link.sales_rep_name,
        repEmail: null,
        linksSent: 0,
        ordersCount: 0,
        paidRevenueMxn: 0,
        totalOrderValueMxn: 0,
      };
      cur.linksSent += 1;
      if (!cur.repName && link.sales_rep_name) cur.repName = link.sales_rep_name;
      map.set(key, cur);
    }

    for (const order of orders) {
      if (!order.sales_id) continue;
      const key = order.sales_id;
      const cur = map.get(key) ?? {
        salesId: key,
        repName: order.sales_rep_name ?? null,
        repEmail: null,
        linksSent: 0,
        ordersCount: 0,
        paidRevenueMxn: 0,
        totalOrderValueMxn: 0,
      };
      cur.ordersCount += 1;
      cur.totalOrderValueMxn += Number(order.total_mxn);
      if (order.payment_status === "paid") {
        cur.paidRevenueMxn += Number(order.total_mxn);
      }
      if (!cur.repName && order.sales_rep_name) cur.repName = order.sales_rep_name;
      map.set(key, cur);
    }

    return Array.from(map.values()).sort((a, b) => {
      const numA = Number(a.salesId);
      const numB = Number(b.salesId);
      if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
      return b.totalOrderValueMxn - a.totalOrderValueMxn;
    });
  }, [orders, salesLinks, salesReps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.fulfillment_status !== statusFilter) {
        return false;
      }
      if (salesFilter !== "all" && (o.sales_id ?? "") !== salesFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_email.toLowerCase().includes(q) ||
        (o.customer_company ?? "").toLowerCase().includes(q) ||
        (o.sales_id ?? "").toLowerCase().includes(q) ||
        (o.sales_rep_name ?? "").toLowerCase().includes(q) ||
        (o.envia_tracking_number ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, salesFilter, search]);

  const kpis = useMemo(() => {
    let toEncode = 0;
    let encoded = 0;
    let shipped = 0;
    let paidRevenue = 0;

    for (const o of orders) {
      if (o.fulfillment_status === "to_encode") toEncode += 1;
      if (o.fulfillment_status === "encoded") encoded += 1;
      if (
        o.fulfillment_status === "shipped" ||
        o.fulfillment_status === "delivered"
      ) {
        shipped += 1;
      }
      if (o.payment_status === "paid") paidRevenue += Number(o.total_mxn);
    }

    return { toEncode, encoded, shipped, paidRevenue };
  }, [orders]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/orders");
      const data = (await res.json().catch(() => ({}))) as {
        orders?: StoreOrderRow[];
      };
      if (res.ok && data.orders) {
        setOrders(data.orders);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleOrderAction(
    orderId: string,
    payload: {
      action?: "mark_paid";
      fulfillment_status?: StoreFulfillmentStatus;
    },
    successMsg: string
  ) {
    setBusyAction(payload.action ?? payload.fulfillment_status ?? "update");
    setDrawerError(null);
    setDrawerFeedback(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: StoreOrderRow;
        error?: string;
      };
      if (!res.ok || !data.order) {
        setDrawerError(data.error ?? "No se pudo actualizar el pedido.");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? data.order! : o))
      );
      setDrawerFeedback(successMsg);
    } catch {
      setDrawerError("Error de red al actualizar el pedido.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGenerateEnviaLabel(order: StoreOrderRow) {
    setBusyAction("envia_label");
    setDrawerError(null);
    setDrawerFeedback(null);

    try {
      const res = await fetch(`/api/admin/orders/${order.id}/envia-label`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carrier: selectedCarrier || order.envia_carrier || "estafeta",
          service: order.envia_service || "ground",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        order?: StoreOrderRow;
        label?: { trackingNumber: string; mode: string };
        error?: string;
      };
      if (!res.ok || !data.order) {
        setDrawerError(data.error ?? "No se pudo generar la guía Envia.");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? data.order! : o))
      );
      setDrawerFeedback(
        `Guía Envia generada: ${data.label?.trackingNumber ?? ""}${
          data.label?.mode === "sandbox_fallback" ? " (Modo Sandbox)" : ""
        }`
      );
    } catch {
      setDrawerError("Error de red al conectar con Envia.com.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCopyUrl(code: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore
    }
  }

  function buildTagEncodeUrl(code: string, planTier: PlanTier): string {
    return planTier === "teams"
      ? `https://${idDomain}/c/${code}`
      : `https://${idDomain}/t/${code}`;
  }

  return (
    <PolarisShell
      activeNav="orders"
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Pedidos & Envíos"
      headerMeta={`${orders.length} órdenes · Ecart Pay + Envia.com`}
      headerStatus={hasEnviaKey && hasEcartKey ? "Producción" : "Modo Sandbox"}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-polaris-ink">
              Back Office · Pedidos, Grabado NFC y Envíos
            </h1>
            <p className="mt-1 text-sm text-polaris-muted">
              Administra tus ventas de la tienda `chads.mx`, graba los chips
              NFC generados y emite guías en 1 clic con Envia.com.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-polaris-border bg-white px-3 py-1 text-[11px] font-medium text-polaris-muted">
              Ecart Pay: {hasEcartKey ? "Live" : "Sandbox"} · Envia:{" "}
              {hasEnviaKey ? "Live" : "Sandbox"}
            </span>
          </div>
        </div>

        {/* ACCIONES RÁPIDAS */}
        <section className="space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-polaris-muted">
            Acciones rápidas
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/"
              target="_blank"
              className="flex items-center gap-3 rounded-2xl border border-polaris-peachBorder bg-polaris-peachBg px-4 py-3 text-left shadow-polaris transition-colors hover:bg-[#FFE9D6]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-chads-accent/15 text-[#D95200]">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412]">
                Abrir Tienda (chads.mx)
                <ExternalLink className="h-3.5 w-3.5" />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setStatusFilter("to_encode")}
              className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-4 py-3 text-left shadow-polaris hover:border-polaris-borderStrong"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-polaris-ink">
                <Nfc className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-polaris-ink">
                Cola por grabar ({kpis.toEncode})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter("encoded")}
              className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-4 py-3 text-left shadow-polaris hover:border-polaris-borderStrong"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-polaris-ink">
                <Truck className="h-4 w-4" />
              </span>
              <span className="text-xs font-semibold text-polaris-ink">
                Listos para guía ({kpis.encoded})
              </span>
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-3 rounded-2xl border border-polaris-border bg-white px-4 py-3 text-left shadow-polaris hover:border-polaris-borderStrong disabled:opacity-60"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3F4F6] text-polaris-ink">
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
              </span>
              <span className="text-xs font-semibold text-polaris-ink">
                Actualizar pedidos
              </span>
            </button>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-polaris-border bg-white p-4 shadow-polaris">
            <p className="text-xs font-medium text-polaris-muted">
              Por grabar NFC
            </p>
            <p className="mt-1 text-2xl font-bold text-polaris-ink">
              {kpis.toEncode}
            </p>
          </div>
          <div className="rounded-2xl border border-polaris-border bg-white p-4 shadow-polaris">
            <p className="text-xs font-medium text-polaris-muted">
              Listos para envío
            </p>
            <p className="mt-1 text-2xl font-bold text-polaris-ink">
              {kpis.encoded}
            </p>
          </div>
          <div className="rounded-2xl border border-polaris-border bg-white p-4 shadow-polaris">
            <p className="text-xs font-medium text-polaris-muted">
              Enviados (Envia)
            </p>
            <p className="mt-1 text-2xl font-bold text-polaris-ink">
              {kpis.shipped}
            </p>
          </div>
          <div className="rounded-2xl border border-polaris-border bg-white p-4 shadow-polaris">
            <p className="text-xs font-medium text-polaris-muted">
              Ventas pagadas
            </p>
            <p className="mt-1 text-2xl font-bold text-polaris-ink">
              {formatMxn(kpis.paidRevenue)}
            </p>
          </div>
        </section>

        {/* Orders Table */}
        <section className="rounded-2xl border border-polaris-border bg-white shadow-polaris">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-polaris-border px-5 py-3.5">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-polaris-subtle" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar orden, cliente o guía..."
                className="w-full rounded-xl border border-polaris-borderStrong bg-white py-1.5 pl-8 pr-3 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  "all",
                  "pending_payment",
                  "to_encode",
                  "encoded",
                  "shipped",
                  "delivered",
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={
                    statusFilter === st
                      ? "rounded-lg bg-polaris-ink px-2.5 py-1 text-[11px] font-medium text-white"
                      : "rounded-lg px-2.5 py-1 text-[11px] text-polaris-muted hover:bg-polaris-canvas"
                  }
                >
                  {st === "all" ? "Todos" : FULFILLMENT_META[st].label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                  <th className="px-5 py-2.5">Orden</th>
                  <th className="px-4 py-2.5">Cliente</th>
                  <th className="px-4 py-2.5">Vendedor (UTM)</th>
                  <th className="px-4 py-2.5">Plan / Chips</th>
                  <th className="px-4 py-2.5">Pago</th>
                  <th className="px-4 py-2.5">Surtido</th>
                  <th className="px-4 py-2.5">Guía Envia</th>
                  <th className="px-5 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-polaris-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-12 text-center text-xs text-polaris-muted"
                    >
                      Todavía no hay pedidos en esta vista. Crea una orden de
                      prueba desde{" "}
                      <Link
                        href="/"
                        className="font-semibold text-chads-accent hover:underline"
                      >
                        la tienda chads.mx
                      </Link>
                      .
                    </td>
                  </tr>
                ) : (
                  filtered.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => {
                        setSelectedOrderId(order.id);
                        setSelectedCarrier(order.envia_carrier || "estafeta");
                        setDrawerError(null);
                        setDrawerFeedback(null);
                      }}
                      className="cursor-pointer hover:bg-polaris-surfaceHover"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-mono font-semibold text-polaris-ink">
                          {order.order_number}
                        </p>
                        <p className="text-[11px] text-polaris-muted">
                          {formatDateTime(order.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-polaris-ink">
                          {order.customer_name}
                        </p>
                        <p className="text-[11px] text-polaris-muted">
                          {order.customer_email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        {order.sales_id ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5F0] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#FF5500] ring-1 ring-[#FFD6C2]">
                              <BadgeCheck className="h-3 w-3" />
                              {order.sales_id}
                            </span>
                            {order.sales_rep_name ? (
                              <p className="mt-0.5 text-[10.5px] text-polaris-muted">
                                {order.sales_rep_name}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[11px] text-polaris-muted">Directo</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-semibold uppercase text-polaris-ink">
                          {order.plan_tier}
                        </span>
                        <span className="ml-1.5 text-[11px] text-polaris-muted">
                          {order.provisioned_tag_codes?.length || 0} chip(s)
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={
                            order.payment_status === "paid"
                              ? "rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-successInk"
                              : "rounded-full bg-polaris-warnBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-warnInk"
                          }
                        >
                          {order.payment_status === "paid"
                            ? "Pagado"
                            : "Pendiente"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${FULFILLMENT_META[order.fulfillment_status].badgeClass}`}
                        >
                          {FULFILLMENT_META[order.fulfillment_status].label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-polaris-muted">
                        {order.envia_tracking_number ?? "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-polaris-ink">
                        {formatMxn(Number(order.total_mxn))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SALESMAN UTM ATTRIBUTION & DEMO LINKS REGISTRY */}
        <section className="rounded-2xl border border-polaris-border bg-white shadow-polaris">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-polaris-border px-5 py-4">
            <div className="flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-[#FF5500]" />
              <div>
                <h2 className="text-sm font-bold text-polaris-ink">
                  Atribución por Vendedor (Sales ID / UTM)
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  Ligas enviadas desde el botón &quot;Adquirir producto&quot; en demo.chads.mx y ventas atribuidas.
                </p>
              </div>
            </div>

            {salesSummary.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSalesFilter("all")}
                  className={
                    salesFilter === "all"
                      ? "rounded-lg bg-[#111111] px-2.5 py-1 text-[11px] font-bold text-white"
                      : "rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                  }
                >
                  Todos los vendedores
                </button>
                {salesSummary.map((rep) => (
                  <button
                    key={rep.salesId}
                    type="button"
                    onClick={() =>
                      setSalesFilter((cur) =>
                        cur === rep.salesId ? "all" : rep.salesId
                      )
                    }
                    className={
                      salesFilter === rep.salesId
                        ? "rounded-lg bg-[#FF5500] px-2.5 py-1 font-mono text-[11px] font-bold text-white"
                        : "rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:border-[#FF5500]"
                    }
                  >
                    {rep.salesId} ({rep.ordersCount} ventas · {rep.linksSent} ligas)
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Per-Salesman Summary Cards */}
          {salesSummary.length > 0 ? (
            <div className="grid gap-3 border-b border-polaris-border bg-polaris-canvas/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
              {salesSummary.map((rep) => (
                <div
                  key={rep.salesId}
                  className="rounded-xl border border-polaris-border bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#FF5500]">
                      Vendedor #{rep.salesId}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {rep.linksSent} ligas
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-semibold text-polaris-ink">
                    {rep.repName || "Ejecutivo de Ventas"}
                  </p>
                  {rep.repEmail ? (
                    <p className="truncate font-mono text-[10.5px] text-polaris-muted">
                      {rep.repEmail}
                    </p>
                  ) : null}
                  <div className="mt-2 flex items-baseline justify-between border-t border-slate-100 pt-2 text-[11px]">
                    <span className="text-polaris-muted">
                      {rep.ordersCount} pedido(s)
                    </span>
                    <strong className="font-mono text-polaris-ink">
                      {formatMxn(rep.totalOrderValueMxn)}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Recent Demo UTM Links Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                  <th className="px-5 py-2.5">Fecha</th>
                  <th className="px-4 py-2.5">Vendedor (sales_id)</th>
                  <th className="px-4 py-2.5">Cliente / Empresa</th>
                  <th className="px-4 py-2.5">Plan</th>
                  <th className="px-4 py-2.5">Canal</th>
                  <th className="px-4 py-2.5">Estatus</th>
                  <th className="px-5 py-2.5 text-right">Liga UTM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-polaris-border">
                {salesLinks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-8 text-center text-xs text-polaris-muted"
                    >
                      Aún no se han generado ligas desde el botón &quot;Adquirir producto&quot; en demo.chads.mx.
                    </td>
                  </tr>
                ) : (
                  salesLinks.map((link) => (
                    <tr key={link.id} className="hover:bg-polaris-surfaceHover">
                      <td className="px-5 py-3 text-[11px] text-polaris-muted">
                        {formatDateTime(link.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-[11px] font-bold text-[#FF5500]">
                          {link.sales_id}
                        </span>
                        {link.sales_rep_name ? (
                          <p className="text-[10.5px] text-polaris-muted">
                            {link.sales_rep_name}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-polaris-ink">
                          {link.client_company || "Prospecto Demo"}
                        </p>
                        {link.client_contact ? (
                          <p className="text-[10.5px] text-polaris-muted">
                            {link.client_contact}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-semibold uppercase text-polaris-ink">
                          {link.plan_tier}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] capitalize text-polaris-muted">
                        {link.delivery_channel === "whatsapp"
                          ? "WhatsApp"
                          : link.delivery_channel === "direct"
                            ? "Directo"
                            : "Copiada"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            link.status === "converted"
                              ? "rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-semibold text-polaris-successInk"
                              : "rounded-full bg-polaris-infoBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-infoInk"
                          }
                        >
                          {link.status === "converted"
                            ? "Convertida"
                            : "Enviada"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <a
                          href={link.checkout_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-chads-accent hover:underline"
                        >
                          <Link2 className="h-3 w-3" />
                          Ver liga
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* ORDER FULFILLMENT DRAWER (Ecart Pay + NFC Encoding Queue + Envia.com Label) */}
      {selectedOrder ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-polaris-border px-5 py-4">
              <div>
                <h2 className="font-mono text-sm font-bold text-polaris-ink">
                  {selectedOrder.order_number}
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  {selectedOrder.customer_name} · {selectedOrder.customer_email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                className="rounded-xl p-1.5 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {drawerFeedback ? (
                <div className="rounded-xl border border-emerald-200 bg-polaris-successBg px-3.5 py-2.5 text-xs font-medium text-polaris-successInk">
                  {drawerFeedback}
                </div>
              ) : null}
              {drawerError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {drawerError}
                </div>
              ) : null}

              {selectedOrder.sales_id || selectedOrder.utm_source ? (
                <div className="rounded-2xl border border-[#FFD6C2] bg-[#FFF5F0] p-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FF5500]">
                    <BadgeCheck className="h-4 w-4" />
                    <span>Atribución Comercial (Vendedor UTM)</span>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-[11.5px]">
                    <div>
                      <dt className="text-slate-500">Sales ID</dt>
                      <dd className="font-mono font-bold text-[#111111]">
                        {selectedOrder.sales_id ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Vendedor</dt>
                      <dd className="font-bold text-[#111111]">
                        {selectedOrder.sales_rep_name ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Fuente / Medio</dt>
                      <dd className="font-mono text-[#111111]">
                        {selectedOrder.utm_source ?? "—"} / {selectedOrder.utm_medium ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Campaña</dt>
                      <dd className="truncate font-mono text-[#111111]">
                        {selectedOrder.utm_campaign ?? "—"}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : null}

              {/* STEP 1: ECART PAY PAYMENT */}
              <div className="rounded-2xl border border-polaris-border p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                    <CreditCard className="h-4 w-4 text-chads-accent" />
                    1. Pago Ecart Pay ({formatMxn(Number(selectedOrder.total_mxn))})
                  </span>
                  <span
                    className={
                      selectedOrder.payment_status === "paid"
                        ? "rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-semibold text-polaris-successInk"
                        : "rounded-full bg-polaris-warnBg px-2.5 py-0.5 text-[11px] font-semibold text-polaris-warnInk"
                    }
                  >
                    {selectedOrder.payment_status === "paid"
                      ? "Pagado"
                      : "Pendiente"}
                  </span>
                </div>

                {selectedOrder.customer_rfc ? (
                  <p className="mt-2 font-mono text-[11px] text-polaris-muted">
                    RFC Facturación CFDI 4.0: {selectedOrder.customer_rfc}
                  </p>
                ) : null}

                {selectedOrder.payment_status !== "paid" ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      handleOrderAction(
                        selectedOrder.id,
                        { action: "mark_paid" },
                        "¡Pago confirmado! Códigos NFC generados y movidos a cola de grabado."
                      )
                    }
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-chads-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                  >
                    {busyAction === "mark_paid" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Confirmar pago y generar chips NFC
                  </button>
                ) : null}
              </div>

              {/* ITEMS TO PRODUCE */}
              <div className="space-y-2 rounded-2xl border border-polaris-border p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                  <Package className="h-4 w-4 text-polaris-muted" />
                  Artículos y grabado láser
                </p>
                {(Array.isArray(selectedOrder.items)
                  ? (selectedOrder.items as unknown as CartOrderItem[])
                  : []
                ).map((item, idx) => (
                  <div
                    key={`${item.sku}-${idx}`}
                    className="rounded-xl bg-polaris-canvas px-3 py-2 text-xs"
                  >
                    <p className="font-semibold text-polaris-ink">
                      {item.quantity}× {item.name}
                    </p>
                    <p className="text-[11px] text-polaris-muted">
                      Texto grabado: <strong>{item.printedName}</strong> ·
                      Acabado: {item.cardFinish}
                    </p>
                  </div>
                ))}
              </div>

              {/* STEP 2: NFC CHIP ENCODING QUEUE */}
              <div className="space-y-2.5 rounded-2xl border border-polaris-border p-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                    <Nfc className="h-4 w-4 text-chads-accent" />
                    2. Cola de Grabado NFC
                  </p>
                  <span className="font-mono text-[11px] text-polaris-muted">
                    {selectedOrder.provisioned_tag_codes?.length || 0} chip(s)
                  </span>
                </div>

                {(selectedOrder.provisioned_tag_codes?.length || 0) === 0 ? (
                  <p className="text-xs text-polaris-muted">
                    Los códigos NFC se generan automáticamente en cuanto se
                    confirme el pago.
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {selectedOrder.provisioned_tag_codes.map((code) => {
                        const url = buildTagEncodeUrl(
                          code,
                          selectedOrder.plan_tier
                        );
                        return (
                          <div
                            key={code}
                            className="flex items-center justify-between gap-2 rounded-xl bg-polaris-canvas px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-bold text-polaris-ink">
                                {code}
                              </p>
                              <p className="truncate font-mono text-[10px] text-polaris-muted">
                                {url}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyUrl(code, url)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-polaris-border bg-white px-2.5 py-1 text-[11px] font-medium text-polaris-ink hover:bg-polaris-surfaceHover"
                            >
                              {copiedCode === code ? (
                                <>
                                  <Check className="h-3 w-3 text-[#12B76A]" />
                                  Copiada
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copiar URL
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {selectedOrder.fulfillment_status === "to_encode" ? (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          handleOrderAction(
                            selectedOrder.id,
                            { fulfillment_status: "encoded" },
                            "Chips marcados como grabados y listos para generar guía Envia."
                          )
                        }
                        className="w-full rounded-xl bg-polaris-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-black disabled:opacity-60"
                      >
                        Marcar chips como grabados ✓
                      </button>
                    ) : null}
                  </>
                )}
              </div>

              {/* STEP 3: ENVIA.COM SHIPPING LABEL GENERATOR */}
              <div className="space-y-3 rounded-2xl border border-polaris-border p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                  <Truck className="h-4 w-4 text-chads-accent" />
                  3. Logística y Guía Envia.com
                </p>

                {(() => {
                  const addr = (selectedOrder.shipping_address ??
                    {}) as Partial<ShippingAddressInput>;
                  return (
                    <div className="rounded-xl bg-polaris-canvas p-3 text-xs text-polaris-muted">
                      <p className="font-semibold text-polaris-ink">
                        {addr.street} {addr.number}
                        {addr.district ? `, ${addr.district}` : ""}
                      </p>
                      <p>
                        {addr.city}, {addr.state} · C.P. {addr.postalCode}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px]">
                        Tel: {selectedOrder.customer_phone}
                      </p>
                    </div>
                  );
                })()}

                {selectedOrder.envia_tracking_number ? (
                  <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-polaris-successBg p-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-polaris-successInk">
                        {(selectedOrder.envia_carrier || "Envia").toUpperCase()}
                      </span>
                      <span className="font-mono font-bold text-polaris-ink">
                        {selectedOrder.envia_tracking_number}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedOrder.envia_label_url ? (
                        <a
                          href={selectedOrder.envia_label_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-polaris-ink shadow-polaris"
                        >
                          Abrir guía PDF / Rastreo
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : null}
                      <a
                        href={`https://wa.me/${selectedOrder.customer_phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                          `¡Hola ${selectedOrder.customer_name}! Tu pedido Chads (${selectedOrder.order_number}) ya fue enviado por ${(selectedOrder.envia_carrier || "Envia").toUpperCase()}. Tu número de guía es: ${selectedOrder.envia_tracking_number}. Rastréalo aquí: ${selectedOrder.envia_label_url || "https://ship.envia.com"}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Enviar tracking por WhatsApp
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedCarrier}
                      onChange={(e) => setSelectedCarrier(e.target.value)}
                      className="rounded-xl border border-polaris-borderStrong bg-white px-3 py-2 text-xs text-polaris-ink"
                    >
                      <option value="estafeta">Estafeta</option>
                      <option value="fedex">FedEx</option>
                      <option value="dhl">DHL Express</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => handleGenerateEnviaLabel(selectedOrder)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                    >
                      {busyAction === "envia_label" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Truck className="h-4 w-4" />
                      )}
                      Generar guía Envia.com (PDF)
                    </button>
                  </div>
                )}

                {selectedOrder.fulfillment_status === "shipped" ? (
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      handleOrderAction(
                        selectedOrder.id,
                        { fulfillment_status: "delivered" },
                        "Pedido marcado como entregado."
                      )
                    }
                    className="w-full rounded-xl border border-polaris-border bg-white px-3 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
                  >
                    Marcar como Entregado ✓
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </PolarisShell>
  );
}
