import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import type { EcommercePlatform } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface TestWebhookBody {
  org_id?: string;
  platform?: EcommercePlatform;
  customer_email?: string;
  order_total?: number;
}

/**
 * Signed Webhook Self-Test (`POST /api/org/test-webhook`)
 *
 * Authenticates the merchant via Supabase Auth + RLS, signs a synthetic
 * Shopify or Tiendanube payload with the org's real `webhook_secret`, and
 * dispatches it to `/api/webhooks/orders` so the merchant can verify HMAC +
 * attribution end-to-end from `/dashboard/settings`.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("org.webhook.test", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as TestWebhookBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      return NextResponse.json({ error: "org_id válido requerido." }, { status: 400 });
    }

    const platform: EcommercePlatform =
      body.platform === "tiendanube" ? "tiendanube" : "shopify";

    const { data: org, error: orgError } = await supabase
      .from("organizations")
      .select("id, slug, webhook_secret")
      .eq("id", body.org_id)
      .maybeSingle();

    if (orgError || !org) {
      metric("org.webhook.test", 1, { outcome: "not_found", platform });
      return NextResponse.json(
        { error: "Organización no encontrada o sin acceso." },
        { status: 404 }
      );
    }

    const orderTotal =
      typeof body.order_total === "number" && body.order_total > 0
        ? body.order_total
        : 1299;
    const customerEmail =
      body.customer_email?.trim() || "test-webhook@chads.mx";
    const externalId = `CHADS-PING-${Date.now()}`;

    const payloadObj =
      platform === "shopify"
        ? {
            id: externalId,
            total_price: orderTotal.toFixed(2),
            currency: "MXN",
            email: customerEmail,
            processed_at: new Date().toISOString(),
          }
        : {
            id: externalId,
            total: orderTotal.toFixed(2),
            currency: "MXN",
            contact_email: customerEmail,
            paid_at: new Date().toISOString(),
          };

    const rawBody = JSON.stringify(payloadObj);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (platform === "shopify") {
      headers["x-shopify-topic"] = "orders/paid";
      headers["x-shopify-hmac-sha256"] = crypto
        .createHmac("sha256", org.webhook_secret)
        .update(rawBody, "utf8")
        .digest("base64");
    } else {
      headers["x-linkedstore-hmac-sha256"] = crypto
        .createHmac("sha256", org.webhook_secret)
        .update(rawBody, "utf8")
        .digest("hex");
    }

    const targetUrl = new URL(
      `/api/webhooks/orders?org=${encodeURIComponent(org.slug)}&platform=${platform}`,
      request.url
    );

    const webhookRes = await fetch(targetUrl.toString(), {
      method: "POST",
      headers,
      body: rawBody,
      cache: "no-store",
    });

    const responseJson = await webhookRes.json().catch(() => null);

    metric("org.webhook.test", 1, {
      outcome: webhookRes.ok ? "success" : "failed",
      platform,
    });

    return NextResponse.json({
      ok: webhookRes.ok,
      platform,
      http_status: webhookRes.status,
      webhook_response: responseJson,
    });
  } catch (error) {
    console.error("[api/org/test-webhook] Error:", error);
    metric("org.webhook.test", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error al ejecutar la prueba de webhook." },
      { status: 500 }
    );
  } finally {
    metric("org.webhook.test.duration_ms", performance.now() - startedAt);
  }
}
