import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { verifyEcartPaySignature } from "@/lib/commerce/ecartpay";
import { provisionPaidStoreOrder } from "@/lib/commerce/provision";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface EcartPayWebhookPayload {
  id?: string;
  order_id?: string;
  reference?: string;
  status?: string;
  event?: string;
  data?: {
    id?: string;
    reference?: string;
    status?: string;
  };
}

/**
 * Ecart Pay Webhook Receiver (`POST /api/webhooks/ecartpay`)
 * Verifies HMAC signature, marks store_orders as `paid`, upgrades plan_tier
 * and generates NFC chip codes automatically for the fulfillment queue.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const rawBody = await request.text();
    const signature =
      request.headers.get("x-ecartpay-signature") ||
      request.headers.get("x-webhook-signature");

    if (!verifyEcartPaySignature(rawBody, signature)) {
      metric("webhook.ecartpay", 1, { outcome: "invalid_signature" });
      return NextResponse.json(
        { error: "Firma HMAC de Ecart Pay inválida." },
        { status: 401 }
      );
    }

    let payload: EcartPayWebhookPayload = {};
    try {
      payload = JSON.parse(rawBody) as EcartPayWebhookPayload;
    } catch {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const status = (
      payload.status ||
      payload.data?.status ||
      payload.event ||
      ""
    ).toLowerCase();
    const reference = payload.reference || payload.data?.reference || null;
    const ecartId =
      payload.order_id || payload.id || payload.data?.id || null;

    if (!reference && !ecartId) {
      return NextResponse.json(
        { error: "Referencia de pedido requerida." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const query = supabase.from("store_orders").select("id, order_number");
    const { data: order } = reference
      ? await query.eq("order_number", reference).maybeSingle()
      : await query.eq("ecart_pay_order_id", ecartId!).maybeSingle();

    if (!order) {
      metric("webhook.ecartpay", 1, { outcome: "order_not_found" });
      return NextResponse.json(
        { error: "Pedido no encontrado." },
        { status: 404 }
      );
    }

    const isPaid =
      status.includes("paid") ||
      status.includes("approved") ||
      status.includes("completed") ||
      status.includes("succeeded");

    if (isPaid) {
      const result = await provisionPaidStoreOrder(order.id);
      metric("webhook.ecartpay", 1, { outcome: "paid_provisioned" });
      return NextResponse.json({
        ok: true,
        orderNumber: order.order_number,
        provisionedTags: result.tagCodes.length,
      });
    }

    if (status.includes("fail") || status.includes("cancel")) {
      await supabase
        .from("store_orders")
        .update({ payment_status: "failed" })
        .eq("id", order.id);
      metric("webhook.ecartpay", 1, { outcome: "payment_failed" });
    }

    return NextResponse.json({ ok: true, status });
  } finally {
    metric("webhook.ecartpay.duration_ms", performance.now() - startedAt);
  }
}
