import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { isValidUuid } from "@/lib/nfc/crypto";
import {
  getStoreProductBySku,
  type CartOrderItem,
} from "@/lib/commerce/catalog";
import {
  generateEnviaLabel,
  type ShippingAddressInput,
} from "@/lib/commerce/envia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ order_id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();

  try {
    const { order_id: orderId } = await context.params;
    if (!isValidUuid(orderId)) {
      return NextResponse.json({ error: "order_id inválido." }, { status: 400 });
    }

    const session = await getInternalAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      carrier?: string;
      service?: string;
    };

    const admin = getSupabaseAdmin();
    const { data: order } = await admin
      .from("store_orders")
      .select("*")
      .eq("id", orderId)
      .maybeSingle();

    if (!order) {
      return NextResponse.json(
        { error: "Pedido no encontrado." },
        { status: 404 }
      );
    }

    const items = Array.isArray(order.items)
      ? (order.items as unknown as CartOrderItem[])
      : [];

    let weightKg = 0;
    let lengthCm = 15;
    let widthCm = 10;
    let heightCm = 2;

    for (const item of items) {
      const prod = getStoreProductBySku(item.sku);
      if (prod) {
        weightKg += prod.weightKg * Math.max(1, item.quantity || 1);
        lengthCm = Math.max(lengthCm, prod.lengthCm);
        widthCm = Math.max(widthCm, prod.widthCm);
        heightCm += prod.heightCm * Math.max(1, item.quantity || 1);
      }
    }

    const destination = (order.shipping_address ?? {}) as ShippingAddressInput;

    const label = await generateEnviaLabel({
      orderNumber: order.order_number,
      destination: {
        name: destination.name || order.customer_name,
        company: destination.company || order.customer_company || undefined,
        email: destination.email || order.customer_email,
        phone: destination.phone || order.customer_phone,
        street: destination.street || "Centro",
        number: destination.number || "S/N",
        district: destination.district || "Centro",
        city: destination.city || "Monterrey",
        state: destination.state || "NL",
        postalCode: destination.postalCode || "64000",
        country: "MX",
        reference: destination.reference,
      },
      carrier: body.carrier || order.envia_carrier || "estafeta",
      service: body.service || order.envia_service || "ground",
      pkg: {
        weightKg: Math.max(0.1, weightKg || 0.2),
        lengthCm,
        widthCm,
        heightCm: Math.min(40, Math.max(2, heightCm)),
      },
    });

    const { data: updated } = await admin
      .from("store_orders")
      .update({
        envia_carrier: label.carrier,
        envia_service: label.service,
        envia_tracking_number: label.trackingNumber,
        envia_label_url: label.labelUrl,
        fulfillment_status: "shipped",
      })
      .eq("id", order.id)
      .select("*")
      .single();

    metric("admin.order.envia_label", 1, {
      outcome: "success",
      carrier: label.carrier,
      mode: label.mode,
    });

    return NextResponse.json({
      ok: true,
      order: updated,
      label,
    });
  } catch (error) {
    console.error("[api/admin/orders/envia-label] Error:", error);
    metric("admin.order.envia_label", 1, { outcome: "error" });
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al generar la guía en Envia.com.",
      },
      { status: 500 }
    );
  } finally {
    metric("admin.order.envia_label.duration_ms", performance.now() - startedAt);
  }
}
