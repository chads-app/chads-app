import crypto from "node:crypto";
import type { CartOrderItem } from "@/lib/commerce/catalog";

/**
 * Ecart Pay Official Checkout Client (MXN + Cards / SPEI / OXXO)
 *
 * Authentication handshake:
 *  1. POST {baseUrl}/authorizations/token  (HTTP Basic Auth: ECART_PAY_PUBLIC_KEY:ECART_PAY_PRIVATE_KEY)
 *  2. POST {baseUrl}/orders                (Authorization: <token>) -> returns `pay_link`
 *
 * Uses ECART_PAY_ENVIRONMENT ('sandbox' | 'production').
 * Falls back cleanly to local sandbox confirmation URL when keys are not configured.
 */

export interface EcartPayCheckoutResult {
  ecartOrderId: string;
  checkoutUrl: string;
  mode: "live" | "sandbox_fallback";
}

function getEcartPayBaseUrl(): string {
  const env = (process.env.ECART_PAY_ENVIRONMENT ?? "sandbox").toLowerCase();
  return env === "production"
    ? "https://ecartpay.com/api"
    : "https://sandbox.ecartpay.com/api";
}

function splitFullName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] || "Cliente", lastName: "Chads" };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

async function fetchEcartPayToken(
  baseUrl: string,
  publicKey: string,
  privateKey: string
): Promise<string | null> {
  const basic = Buffer.from(`${publicKey}:${privateKey}`, "utf8").toString(
    "base64"
  );
  const res = await fetch(`${baseUrl}/authorizations/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as { token?: string };
  return data.token ?? null;
}

export async function createEcartPayCheckout(params: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: CartOrderItem[];
  shippingMxn: number;
  totalMxn: number;
  appOrigin: string;
}): Promise<EcartPayCheckoutResult> {
  const publicKey = process.env.ECART_PAY_PUBLIC_KEY;
  const privateKey = process.env.ECART_PAY_PRIVATE_KEY;
  const fallbackUrl = `${params.appOrigin}/store/order/${encodeURIComponent(
    params.orderNumber
  )}?sandbox=1`;

  if (!publicKey || !privateKey) {
    return {
      ecartOrderId: `ecp_sbx_${crypto.randomBytes(6).toString("hex")}`,
      checkoutUrl: fallbackUrl,
      mode: "sandbox_fallback",
    };
  }

  try {
    const baseUrl = getEcartPayBaseUrl();
    const token = await fetchEcartPayToken(baseUrl, publicKey, privateKey);
    if (!token) {
      throw new Error("Unable to obtain Ecart Pay authorization token");
    }

    const { firstName, lastName } = splitFullName(params.customerName);
    const cleanPhone = params.customerPhone.replace(/\D/g, "").slice(-10);

    const res = await fetch(`${baseUrl}/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
      },
      body: JSON.stringify({
        email: params.customerEmail,
        first_name: firstName,
        last_name: lastName,
        phone: cleanPhone || "5512345678",
        currency: "MXN",
        notify_url: `${params.appOrigin}/api/webhooks/ecartpay`,
        redirect_url: `${params.appOrigin}/store/order/${encodeURIComponent(
          params.orderNumber
        )}`,
        reference: params.orderNumber,
        items: [
          ...params.items.map((item) => ({
            name: `${item.name} (${item.printedName})`,
            quantity: item.quantity,
            price: item.unitPriceMxn,
          })),
          ...(params.shippingMxn > 0
            ? [
                {
                  name: "Envío nacional Envia.com",
                  quantity: 1,
                  price: params.shippingMxn,
                },
              ]
            : []),
        ],
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      pay_link?: string;
      checkout_url?: string;
      url?: string;
    };

    if (res.ok && (data.pay_link || data.checkout_url || data.url)) {
      return {
        ecartOrderId: data.id || `ecp_${params.orderNumber}`,
        checkoutUrl: (data.pay_link || data.checkout_url || data.url)!,
        mode: "live",
      };
    }
  } catch (error) {
    console.error("[ecartpay] Checkout creation fallback:", error);
  }

  return {
    ecartOrderId: `ecp_sbx_${crypto.randomBytes(6).toString("hex")}`,
    checkoutUrl: fallbackUrl,
    mode: "sandbox_fallback",
  };
}

export function verifyEcartPaySignature(
  rawBody: string,
  headerSig: string | null
): boolean {
  const secret = process.env.ECART_PAY_WEBHOOK_SECRET;
  if (!secret) return true;
  if (!headerSig) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const provided = headerSig.replace(/^sha256=/i, "").trim();
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
