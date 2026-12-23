import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getStoreProductBySku,
  resolveHighestPlanTier,
  type CartOrderItem,
} from "@/lib/commerce/catalog";
import { createEcartPayCheckout } from "@/lib/commerce/ecartpay";
import { normalizeMxStateCode, type ShippingAddressInput } from "@/lib/commerce/envia";
import { sanitizeCell } from "@/lib/security/sanitize";
import type { NfcCardFinish } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface InvoiceBody {
  required?: boolean;
  sameAddress?: boolean;
  rfc?: string;
  legalName?: string;
  cfdiUse?: string;
  street?: string;
  number?: string;
  district?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

interface CheckoutBody {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerCompany?: string;
  customerRfc?: string;
  invoice?: InvoiceBody;
  includeQr?: boolean;
  hasCustomLogo?: boolean;
  shippingAddress?: Partial<ShippingAddressInput>;
  shippingCarrier?: string;
  shippingService?: string;
  shippingPriceMxn?: number;
  salesId?: string;
  salesRepName?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  refLinkId?: string;
  items?: Array<{
    sku: string;
    quantity: number;
    cardFinish?: NfcCardFinish;
    printedName?: string;
  }>;
}

const VALID_FINISHES = new Set<NfcCardFinish>([
  "matte_black",
  "chads_orange",
  "frost_white",
]);

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const body = (await request.json().catch(() => null)) as CheckoutBody | null;
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "Agrega al menos un producto a tu carrito." },
        { status: 400 }
      );
    }

    const customerName = sanitizeCell(body.customerName, 120);
    const customerEmail = sanitizeCell(body.customerEmail, 160).toLowerCase();
    const customerPhone = sanitizeCell(body.customerPhone, 24);
    const invoice = body.invoice?.required ? body.invoice : null;
    const customerCompany =
      sanitizeCell(invoice?.legalName || body.customerCompany, 120) || null;
    const customerRfc =
      sanitizeCell(invoice?.rfc || body.customerRfc, 13).toUpperCase() || null;

    if (invoice && (!customerRfc || customerRfc.length < 12 || !customerCompany)) {
      return NextResponse.json(
        {
          error:
            "Para facturar ingresa RFC válido (12 o 13 caracteres) y Razón Social.",
        },
        { status: 400 }
      );
    }

    if (
      customerName.length < 2 ||
      !customerEmail.includes("@") ||
      customerPhone.replace(/\D/g, "").length < 10
    ) {
      return NextResponse.json(
        { error: "Nombre, correo electrónico y teléfono (10 dígitos) son requeridos." },
        { status: 400 }
      );
    }

    const addr = body.shippingAddress ?? {};
    const postalCode = (addr.postalCode ?? "").replace(/\D/g, "").slice(0, 5);
    const street = sanitizeCell(addr.street, 140);
    const city = sanitizeCell(addr.city, 80);
    const state = normalizeMxStateCode(addr.state || "NL");

    if (postalCode.length !== 5 || street.length < 3 || city.length < 2) {
      return NextResponse.json(
        { error: "Completa calle, ciudad y código postal (5 dígitos) para el envío." },
        { status: 400 }
      );
    }

    // Recompute authoritative prices strictly from server catalog
    const normalizedItems: CartOrderItem[] = [];
    let subtotalMxn = 0;

    for (const rawItem of body.items) {
      const product = getStoreProductBySku(rawItem.sku);
      if (!product) {
        return NextResponse.json(
          { error: `Producto desconocido: ${rawItem.sku}` },
          { status: 400 }
        );
      }
      const qty = Math.max(1, Math.min(10000, Math.round(rawItem.quantity || 1)));
      const cardFinish: NfcCardFinish =
        rawItem.cardFinish && VALID_FINISHES.has(rawItem.cardFinish)
          ? rawItem.cardFinish
          : "matte_black";

      subtotalMxn += product.priceMxn * qty;
      normalizedItems.push({
        sku: product.sku,
        name: product.name,
        quantity: qty,
        unitPriceMxn: product.priceMxn,
        planTier: product.planTier,
        deviceType: product.deviceType,
        cardFinish,
        printedName: sanitizeCell(rawItem.printedName, 60) || customerName,
        tagsIncluded: product.tagsIncluded,
      });
    }

    const shippingMxn = Math.max(
      0,
      Math.min(2500, Math.round(Number(body.shippingPriceMxn ?? 139)))
    );
    const totalMxn = subtotalMxn + shippingMxn;
    const planTier = resolveHighestPlanTier(normalizedItems);

    // Attach logged-in user's organization automatically if signed in
    let linkedOrgId: string | null = null;
    try {
      const ssr = await createSupabaseServerClient();
      const {
        data: { user },
      } = await ssr.auth.getUser();
      if (user) {
        const { data: mem } = await ssr
          .from("organization_members")
          .select("org_id")
          .eq("user_id", user.id)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        linkedOrgId = mem?.org_id ?? null;
      }
    } catch {
      // anonymous storefront shopper
    }

    const orderNumber = `CHD-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const shippingAddress: ShippingAddressInput = {
      name: customerName,
      company: customerCompany ?? undefined,
      email: customerEmail,
      phone: customerPhone,
      street,
      number: sanitizeCell(addr.number, 20) || "S/N",
      district: sanitizeCell(addr.district, 80) || "Centro",
      city,
      state,
      postalCode,
      country: "MX",
      reference: sanitizeCell(addr.reference, 120) || undefined,
    };

    const incomingOrigin = new URL(request.url).origin;
    const checkout = await createEcartPayCheckout({
      orderNumber,
      customerName,
      customerEmail,
      customerPhone,
      items: normalizedItems,
      shippingMxn,
      totalMxn,
      appOrigin: incomingOrigin,
    });

    const salesId = sanitizeCell(body.salesId, 48).toLowerCase() || null;
    const salesRepName = sanitizeCell(body.salesRepName, 80) || null;
    const utmSource = sanitizeCell(body.utmSource, 60) || null;
    const utmMedium = sanitizeCell(body.utmMedium, 60) || null;
    const utmCampaign = sanitizeCell(body.utmCampaign, 100) || null;
    const refLinkId = sanitizeCell(body.refLinkId, 64) || null;

    const noteParts: string[] = [];
    noteParts.push(body.includeQr === false ? "Sin QR respaldo" : "Con QR respaldo al reverso");
    if (body.hasCustomLogo) noteParts.push("Logo empresa adjunto");
    if (invoice) {
      const cfdiUse = sanitizeCell(invoice.cfdiUse, 60) || "G03 - Gastos en general";
      const fiscalAddr = invoice.sameAddress
        ? "Misma dirección de envío"
        : [
            sanitizeCell(invoice.street, 100),
            sanitizeCell(invoice.number, 20),
            sanitizeCell(invoice.district, 60),
            sanitizeCell(invoice.city, 60),
            sanitizeCell(invoice.state, 20),
            sanitizeCell(invoice.postalCode, 10),
          ]
            .filter(Boolean)
            .join(", ");
      noteParts.push(
        `Factura: RFC ${customerRfc} · ${customerCompany} · Uso ${cfdiUse} · Dir: ${fiscalAddr}`
      );
    }
    const orderNotes = noteParts.join(" | ").slice(0, 500) || null;

    const supabase = getSupabaseAdmin();
    const { data: order, error } = await supabase
      .from("store_orders")
      .insert({
        order_number: orderNumber,
        org_id: linkedOrgId,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        customer_company: customerCompany,
        customer_rfc: customerRfc,
        plan_tier: planTier,
        items: normalizedItems,
        subtotal_mxn: subtotalMxn,
        shipping_mxn: shippingMxn,
        total_mxn: totalMxn,
        currency: "MXN",
        payment_provider: "ecartpay",
        payment_status: "pending",
        ecart_pay_order_id: checkout.ecartOrderId,
        ecart_pay_checkout_url: checkout.checkoutUrl,
        fulfillment_status: "pending_payment",
        shipping_address: shippingAddress,
        envia_carrier: sanitizeCell(body.shippingCarrier, 40) || "estafeta",
        envia_service: sanitizeCell(body.shippingService, 40) || "ground",
        sales_id: salesId,
        sales_rep_name: salesRepName,
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        notes: orderNotes,
      })
      .select("id, order_number, total_mxn")
      .single();

    if (error || !order) {
      console.error("[api/store/checkout] Insert error:", error?.message);
      metric("store.checkout.created", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo registrar tu pedido." },
        { status: 500 }
      );
    }

    // Mark matching demo salesman link as converted in Admin
    if (refLinkId && /^[0-9a-f-]{36}$/i.test(refLinkId)) {
      await supabase
        .from("demo_sales_links")
        .update({
          status: "converted",
          converted_order_id: order.id,
          converted_at: new Date().toISOString(),
        })
        .eq("id", refLinkId);
    }

    metric("store.checkout.created", 1, {
      outcome: "success",
      plan_tier: planTier,
      mode: checkout.mode,
    });

    return NextResponse.json(
      {
        ok: true,
        orderId: order.id,
        orderNumber: order.order_number,
        totalMxn: order.total_mxn,
        checkoutUrl: checkout.checkoutUrl,
        paymentMode: checkout.mode,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/store/checkout] Unexpected error:", error);
    metric("store.checkout.created", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al procesar el pedido." },
      { status: 500 }
    );
  } finally {
    metric("store.checkout.duration_ms", performance.now() - startedAt);
  }
}
