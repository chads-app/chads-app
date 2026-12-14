import crypto from "node:crypto";
import type { EcommercePlatform } from "../types/database";
import { isValidUuid } from "../nfc/crypto";
import { normalizeEmail, normalizePhone } from "../identity/normalize";

export interface NormalizedOrderWebhook {
  platform: EcommercePlatform;
  externalOrderId: string;
  orderTotal: number;
  currency: string;
  email: string | null;
  phone: string | null;
  chadsPid: string | null;
  paidAt: Date;
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function extractPidFromUrl(urlStr: string | null): string | null {
  if (!urlStr) return null;
  try {
    const parsed = urlStr.startsWith("http")
      ? new URL(urlStr)
      : new URL(urlStr, "https://placeholder.local");
    const pid = parsed.searchParams.get("chads_pid");
    return isValidUuid(pid) ? pid : null;
  } catch {
    return null;
  }
}

function extractPidFromNoteAttributes(payload: UnknownRecord): string | null {
  const directPid = asString(payload.chads_pid);
  if (isValidUuid(directPid)) return directPid;

  const noteAttrs = payload.note_attributes;
  if (Array.isArray(noteAttrs)) {
    for (const item of noteAttrs) {
      const rec = asRecord(item);
      if (!rec) continue;
      const key = (asString(rec.name) ?? asString(rec.key) ?? "").toLowerCase();
      const val = asString(rec.value);
      if (key === "chads_pid" && isValidUuid(val)) {
        return val;
      }
    }
  }

  const landingPid = extractPidFromUrl(asString(payload.landing_site));
  if (landingPid) return landingPid;

  const refPid = extractPidFromUrl(asString(payload.referring_site));
  if (refPid) return refPid;

  const landingUrlPid = extractPidFromUrl(asString(payload.landing_url));
  if (landingUrlPid) return landingUrlPid;

  return null;
}

export function detectOrderPlatform(
  headers: Headers,
  queryPlatform: string | null,
  payload: UnknownRecord
): EcommercePlatform {
  const q = queryPlatform?.toLowerCase();
  if (q === "shopify" || q === "tiendanube") return q;

  if (
    headers.get("x-shopify-hmac-sha256") ||
    headers.get("x-shopify-topic") ||
    headers.get("x-shopify-shop-domain")
  ) {
    return "shopify";
  }

  if (
    headers.get("x-linkedstore-hmac-sha256") ||
    headers.get("x-tiendanube-hmac-sha256") ||
    "store_id" in payload ||
    "contact_email" in payload
  ) {
    return "tiendanube";
  }

  const bodyPlatform = asString(payload.platform)?.toLowerCase();
  if (bodyPlatform === "tiendanube") return "tiendanube";
  return "shopify";
}

export function normalizeOrderPayload(
  rawPayload: unknown,
  platform: EcommercePlatform
): NormalizedOrderWebhook | null {
  const payload = asRecord(rawPayload);
  if (!payload) return null;

  const customer = asRecord(payload.customer);
  const billingAddress = asRecord(payload.billing_address);
  const shippingAddress = asRecord(payload.shipping_address);

  const externalOrderId =
    asString(payload.id) ??
    asString(payload.order_id) ??
    asString(payload.order_number) ??
    asString(payload.number);

  if (!externalOrderId) return null;

  const orderTotal = Math.max(
    0,
    asNumber(
      payload.total_price ??
        payload.current_total_price ??
        payload.total ??
        payload.order_total ??
        payload.subtotal
    )
  );

  const currency = (asString(payload.currency) ?? "MXN").toUpperCase();

  const rawEmail =
    asString(payload.email) ??
    asString(payload.contact_email) ??
    asString(customer?.email) ??
    null;

  const rawPhone =
    asString(payload.phone) ??
    asString(payload.contact_phone) ??
    asString(customer?.phone) ??
    asString(billingAddress?.phone) ??
    asString(shippingAddress?.phone) ??
    null;

  const paidAtRaw =
    asString(payload.processed_at) ??
    asString(payload.paid_at) ??
    asString(payload.updated_at) ??
    asString(payload.created_at);
  const parsedDate = paidAtRaw ? new Date(paidAtRaw) : new Date();
  const paidAt = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  return {
    platform,
    externalOrderId,
    orderTotal: Math.round(orderTotal * 100) / 100,
    currency,
    email: normalizeEmail(rawEmail),
    phone: normalizePhone(rawPhone),
    chadsPid: extractPidFromNoteAttributes(payload),
    paidAt,
  };
}

function timingSafeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Shopify HMAC (base64), Tiendanube HMAC (hex), or direct
 * `x-chads-webhook-secret` header using constant-time comparisons.
 */
export function verifyOrderWebhookAuth(params: {
  rawBody: string;
  headers: Headers;
  orgWebhookSecret: string;
}): { ok: boolean; method: "shopify_hmac" | "tiendanube_hmac" | "chads_secret" | "none" } {
  const { rawBody, headers, orgWebhookSecret } = params;

  const shopifyHmac = headers.get("x-shopify-hmac-sha256");
  if (shopifyHmac) {
    const digest = crypto
      .createHmac("sha256", orgWebhookSecret)
      .update(rawBody, "utf8")
      .digest("base64");
    return { ok: timingSafeCompare(shopifyHmac.trim(), digest), method: "shopify_hmac" };
  }

  const tiendanubeHmac =
    headers.get("x-linkedstore-hmac-sha256") ??
    headers.get("x-tiendanube-hmac-sha256");
  if (tiendanubeHmac) {
    const digest = crypto
      .createHmac("sha256", orgWebhookSecret)
      .update(rawBody, "utf8")
      .digest("hex");
    return {
      ok: timingSafeCompare(tiendanubeHmac.trim().toLowerCase(), digest.toLowerCase()),
      method: "tiendanube_hmac",
    };
  }

  const directSecret = headers.get("x-chads-webhook-secret");
  if (directSecret) {
    return {
      ok: timingSafeCompare(directSecret.trim(), orgWebhookSecret),
      method: "chads_secret",
    };
  }

  return { ok: false, method: "none" };
}
