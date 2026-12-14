import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  detectOrderPlatform,
  normalizeOrderPayload,
  verifyOrderWebhookAuth,
} from "@/lib/attribution/orders";
import { buildPhoneLookupVariants } from "@/lib/identity/normalize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Unified Order Attribution Engine (`POST /api/webhooks/orders`)
 *
 * Compatible with Tiendanube (`order/paid`) and Shopify (`orders/paid`).
 * Pass `?org=<org_slug>` (or header `x-chads-org-slug`) plus platform HMAC or
 * `x-chads-webhook-secret`.
 *
 * Resolution priority inside `organizations.attribution_window_days`:
 *   1. Direct `chads_pid` on the order payload / landing URL
 *   2. Normalized `email` or `phone` match in `identity_graph` -> `chads_pid`
 *   3. Most recent physical `tap_events` record prior to order payment -> saves
 *      idempotent `attributed_conversions` row with `staff_commission`.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const rawBody = await request.text();
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      metric("orders.webhook", 1, { outcome: "invalid_json" });
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
      metric("orders.webhook", 1, { outcome: "invalid_payload" });
      return NextResponse.json(
        { error: "Order payload must be a JSON object." },
        { status: 400 }
      );
    }

    const payloadObj = parsedBody as Record<string, unknown>;
    const orgSlug =
      request.nextUrl.searchParams.get("org") ??
      request.headers.get("x-chads-org-slug") ??
      (typeof payloadObj.org_slug === "string" ? payloadObj.org_slug : null);

    if (!orgSlug) {
      metric("orders.webhook", 1, { outcome: "missing_org" });
      return NextResponse.json(
        { error: "Missing organization slug (?org=<slug> or x-chads-org-slug)." },
        { status: 400 }
      );
    }

    const platform = detectOrderPlatform(
      request.headers,
      request.nextUrl.searchParams.get("platform"),
      payloadObj
    );

    const supabase = getSupabaseAdmin();
    const { data: org, error: orgError } = await supabase
      .from("organizations")
      .select("id, slug, webhook_secret, attribution_window_days, commission_rate")
      .eq("slug", orgSlug.trim().toLowerCase())
      .maybeSingle();

    if (orgError || !org) {
      metric("orders.webhook", 1, { outcome: "org_not_found", platform });
      return NextResponse.json(
        { error: "Organization not found." },
        { status: 404 }
      );
    }

    // Fail-closed webhook authentication
    const auth = verifyOrderWebhookAuth({
      rawBody,
      headers: request.headers,
      orgWebhookSecret: org.webhook_secret,
    });

    if (!auth.ok) {
      metric("orders.webhook", 1, { outcome: "unauthorized", platform });
      return NextResponse.json(
        { error: "Invalid webhook signature or secret." },
        { status: 401 }
      );
    }

    const order = normalizeOrderPayload(payloadObj, platform);
    if (!order) {
      metric("orders.webhook", 1, { outcome: "unparseable_order", platform });
      return NextResponse.json(
        { error: "Unable to extract external order ID from payload." },
        { status: 400 }
      );
    }

    // Build candidate chads_pid set via direct PID + identity_graph (email & phone in parallel)
    const candidatePids = new Set<string>();
    if (order.chadsPid) {
      candidatePids.add(order.chadsPid);
    }

    const phoneVariants = buildPhoneLookupVariants(order.phone);
    const [emailMatches, phoneMatches] = await Promise.all([
      order.email
        ? supabase
            .from("identity_graph")
            .select("chads_pid")
            .eq("org_id", org.id)
            .ilike("email", order.email)
        : Promise.resolve({ data: null, error: null }),
      phoneVariants.length > 0
        ? supabase
            .from("identity_graph")
            .select("chads_pid")
            .eq("org_id", org.id)
            .in("phone", phoneVariants)
        : Promise.resolve({ data: null, error: null }),
    ]);

    for (const row of emailMatches.data ?? []) {
      candidatePids.add(row.chads_pid);
    }
    for (const row of phoneMatches.data ?? []) {
      candidatePids.add(row.chads_pid);
    }

    if (candidatePids.size === 0) {
      metric("orders.webhook", 1, { outcome: "unmatched_no_identity", platform });
      return NextResponse.json({
        ok: true,
        attributed: false,
        reason: "No matching chads_pid, email, or phone found in identity graph.",
        external_order_id: order.externalOrderId,
      });
    }

    // Find most recent tap event inside attribution_window_days prior to order payment
    const windowMs = org.attribution_window_days * 24 * 60 * 60 * 1000;
    const windowStartIso = new Date(order.paidAt.getTime() - windowMs).toISOString();
    const paidAtIso = order.paidAt.toISOString();

    const { data: matchedTap, error: tapError } = await supabase
      .from("tap_events")
      .select("id, tag_id, store_id, chads_pid, created_at")
      .eq("org_id", org.id)
      .in("chads_pid", Array.from(candidatePids))
      .gte("created_at", windowStartIso)
      .lte("created_at", paidAtIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (tapError) {
      console.error("[orders-webhook] Error querying tap_events:", tapError.message);
      metric("orders.webhook", 1, { outcome: "db_error", platform });
      return NextResponse.json(
        { error: "Database error during attribution lookup." },
        { status: 500 }
      );
    }

    if (!matchedTap) {
      metric("orders.webhook", 1, { outcome: "outside_window", platform });
      return NextResponse.json({
        ok: true,
        attributed: false,
        reason: `No physical NFC tap found within the ${org.attribution_window_days}-day attribution window.`,
        external_order_id: order.externalOrderId,
      });
    }

    // Fetch tag metadata to confirm staff assignment for commission
    const { data: tag } = await supabase
      .from("nfc_tags")
      .select("id, tag_code, staff_name")
      .eq("id", matchedTap.tag_id)
      .maybeSingle();

    const tapTimeMs = new Date(matchedTap.created_at).getTime();
    const diffHours = Math.max(0, (order.paidAt.getTime() - tapTimeMs) / (1000 * 60 * 60));
    const timeToConvertHours = Math.round(diffHours * 100) / 100;

    const commissionRate = Number(org.commission_rate ?? 0);
    const staffCommission =
      tag?.staff_name && commissionRate > 0
        ? Math.round(order.orderTotal * commissionRate * 100) / 100
        : 0;

    const customerIdentifier =
      order.email ?? order.phone ?? matchedTap.chads_pid;

    const { data: conversion, error: insertError } = await supabase
      .from("attributed_conversions")
      .insert({
        org_id: org.id,
        store_id: matchedTap.store_id,
        tag_id: matchedTap.tag_id,
        tap_event_id: matchedTap.id,
        external_order_id: order.externalOrderId,
        platform: order.platform,
        order_total: order.orderTotal,
        currency: order.currency,
        staff_commission: staffCommission,
        customer_identifier: customerIdentifier,
        time_to_convert_hours: timeToConvertHours,
      })
      .select("id, order_total, staff_commission, time_to_convert_hours")
      .single();

    if (insertError) {
      // PostgreSQL 23505 unique_violation -> idempotent replay from Shopify / Tiendanube
      if (insertError.code === "23505") {
        metric("orders.webhook", 1, { outcome: "duplicate", platform });
        return NextResponse.json({
          ok: true,
          attributed: true,
          duplicate: true,
          external_order_id: order.externalOrderId,
        });
      }

      console.error("[orders-webhook] Insert error:", insertError.message);
      metric("orders.webhook", 1, { outcome: "insert_error", platform });
      return NextResponse.json(
        { error: "Failed to persist attributed conversion." },
        { status: 500 }
      );
    }

    metric("orders.webhook", 1, { outcome: "attributed", platform });
    metric("orders.attributed_total", order.orderTotal, {
      platform,
      currency: order.currency,
    });

    return NextResponse.json(
      {
        ok: true,
        attributed: true,
        conversion_id: conversion.id,
        external_order_id: order.externalOrderId,
        platform: order.platform,
        store_id: matchedTap.store_id,
        tag_code: tag?.tag_code ?? null,
        staff_name: tag?.staff_name ?? null,
        order_total: conversion.order_total,
        staff_commission: conversion.staff_commission,
        time_to_convert_hours: conversion.time_to_convert_hours,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[orders-webhook] Unexpected error:", error);
    metric("orders.webhook", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Internal server error processing order webhook." },
      { status: 500 }
    );
  } finally {
    metric("orders.webhook.duration_ms", performance.now() - startedAt);
  }
}
