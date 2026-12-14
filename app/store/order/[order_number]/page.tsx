import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Nfc,
  Package,
  Truck,
} from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { ChadsLogo } from "@/components/chads-logo";
import type { CartOrderItem } from "@/lib/commerce/catalog";

export const dynamic = "force-dynamic";

interface OrderPageProps {
  params: Promise<{ order_number: string }>;
  searchParams: Promise<{ sandbox?: string }>;
}

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

const STEP_LABELS = [
  { key: "pending_payment", label: "Orden recibida" },
  { key: "to_encode", label: "Por grabar NFC" },
  { key: "encoded", label: "Chips grabados" },
  { key: "shipped", label: "Enviado (Envia)" },
  { key: "delivered", label: "Entregado" },
];

export default async function StoreOrderConfirmationPage({
  params,
  searchParams,
}: OrderPageProps) {
  const [{ order_number: orderNumber }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  const supabase = getSupabaseAdmin();
  const { data: order } = await supabase
    .from("store_orders")
    .select("*")
    .eq("order_number", orderNumber.trim())
    .maybeSingle();

  if (!order) {
    notFound();
  }

  const items = Array.isArray(order.items)
    ? (order.items as unknown as CartOrderItem[])
    : [];

  const activeStepIdx = Math.max(
    0,
    STEP_LABELS.findIndex((s) => s.key === order.fulfillment_status)
  );

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <Link href="/">
            <ChadsLogo variant="lockup" size="sm" />
          </Link>
          <span className="rounded-full bg-[#111111] px-3 py-1 font-mono text-[11.5px] font-bold text-white">
            {order.order_number}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-6 py-10">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.12)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={
                  order.payment_status === "paid"
                    ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-polaris-successBg text-polaris-successInk"
                    : "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-polaris-peachBg text-[#D95200]"
                }
              >
                {order.payment_status === "paid" ? (
                  <CheckCircle2 className="h-6 w-6" />
                ) : (
                  <Clock className="h-6 w-6" />
                )}
              </div>
              <div>
                <h1 className="text-xl font-bold text-polaris-ink">
                  {order.payment_status === "paid"
                    ? "¡Pago confirmado! Estamos preparando tus chips NFC"
                    : "Pedido registrado · Esperando pago Ecart Pay"}
                </h1>
                <p className="mt-1 text-xs text-polaris-muted">
                  Pedido <strong className="font-mono">{order.order_number}</strong>{" "}
                  para {order.customer_name} ({order.customer_email})
                </p>
              </div>
            </div>

            <span className="rounded-full bg-[#F3F4F6] px-3 py-1 font-mono text-sm font-bold text-polaris-ink">
              {formatMxn(Number(order.total_mxn))}
            </span>
          </div>

          {query.sandbox === "1" && order.payment_status === "pending" ? (
            <div className="mt-4 rounded-2xl border border-polaris-peachBorder bg-polaris-peachBg px-4 py-3 text-xs text-[#9A3412]">
              <strong>Modo Sandbox Ecart Pay activo:</strong> Aún no hay una{" "}
              <code className="font-mono">ECART_PAY_API_KEY</code> configurada en
              Vercel. Puedes aprobar este pago en 1 clic desde tu{" "}
              <Link
                href="/admin/orders"
                className="font-semibold underline hover:text-black"
              >
                Back Office de Operaciones (/admin/orders)
              </Link>{" "}
              para generar los códigos NFC y la guía Envia.com.
            </div>
          ) : null}

          {/* Fulfillment Progress Bar */}
          <div className="mt-6 grid grid-cols-5 gap-2 border-t border-polaris-border pt-5">
            {STEP_LABELS.map((step, idx) => {
              const done = idx <= activeStepIdx;
              return (
                <div key={step.key} className="text-center">
                  <div
                    className={`mx-auto h-2 w-full rounded-full ${
                      done ? "bg-chads-accent" : "bg-[#EAECF0]"
                    }`}
                  />
                  <p
                    className={`mt-2 text-[10px] font-medium ${
                      done ? "text-polaris-ink" : "text-polaris-subtle"
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Items Summary */}
          <div className="mt-6 space-y-2 border-t border-polaris-border pt-5">
            <p className="text-xs font-semibold text-polaris-ink">
              Artículos incluidos
            </p>
            {items.map((item, idx) => (
              <div
                key={`${item.sku}-${idx}`}
                className="flex items-center justify-between rounded-xl bg-polaris-canvas px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <Package className="h-4 w-4 text-chads-accent" />
                  <div>
                    <p className="font-semibold text-polaris-ink">
                      {item.quantity}× {item.name}
                    </p>
                    <p className="text-[11px] text-polaris-muted">
                      Grabado: {item.printedName} · Acabado: {item.cardFinish}
                    </p>
                  </div>
                </div>
                <span className="font-mono font-semibold text-polaris-ink">
                  {formatMxn(item.unitPriceMxn * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Provisioned NFC Codes */}
          {Array.isArray(order.provisioned_tag_codes) &&
          order.provisioned_tag_codes.length > 0 ? (
            <div className="mt-5 rounded-2xl border border-polaris-border bg-polaris-canvas p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-polaris-ink">
                <Nfc className="h-4 w-4 text-chads-accent" />
                Códigos NFC asignados a tu pedido
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {order.provisioned_tag_codes.map((code) => (
                  <span
                    key={code}
                    className="rounded-lg border border-polaris-border bg-white px-2.5 py-1 font-mono text-xs font-semibold text-polaris-ink"
                  >
                    {code}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* Envia.com Tracking */}
          {order.envia_tracking_number ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-polaris-successBg p-4">
              <div className="flex items-center gap-3">
                <Truck className="h-5 w-5 text-polaris-successInk" />
                <div className="text-xs">
                  <p className="font-semibold text-polaris-successInk">
                    Enviado vía {(order.envia_carrier || "Envia").toUpperCase()}
                  </p>
                  <p className="font-mono text-polaris-ink">
                    Guía: {order.envia_tracking_number}
                  </p>
                </div>
              </div>
              {order.envia_label_url ? (
                <a
                  href={order.envia_label_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-polaris-ink shadow-polaris"
                >
                  Rastrear envío
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-polaris-border pt-5">
            <Link
              href="/"
              className="rounded-xl border border-polaris-border px-4 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
            >
              ← Volver a la tienda
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover"
            >
              Ir a mi Portal Chads →
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
