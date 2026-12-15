export interface DestinationUrlParams {
  destinationUrl: string;
  storeId: string;
  tagCode: string;
  chadsPid: string;
}

/**
 * Safely builds the merchant storefront URL with Chads phygital UTM parameters
 * and the cross-domain `chads_pid` token consumed by `public/chads-pixel.js`.
 */
export function buildMerchantDestinationUrl(
  params: DestinationUrlParams
): string {
  const url = new URL(params.destinationUrl);

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported redirect protocol: ${url.protocol}`);
  }

  // Keep WhatsApp deep links clean so mobile OS hands off directly to WhatsApp
  if (
    url.hostname === "wa.me" ||
    url.hostname === "api.whatsapp.com" ||
    url.hostname.endsWith(".whatsapp.com")
  ) {
    return url.toString();
  }

  // Keep internal Chads digital profile links clean so every NFC tap hits the
  // same Vercel Edge CDN cache key (chads_pid is already set as a first-party cookie).
  const configuredIdDomain = (
    process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx"
  ).toLowerCase();
  const hostLower = url.hostname.toLowerCase();
  const isInternalChadsProfile =
    url.pathname.startsWith("/u/") &&
    (hostLower === configuredIdDomain ||
      hostLower === "id.chads.mx" ||
      hostLower === "id-dev.chads.mx" ||
      hostLower.endsWith(".chads.mx"));

  if (isInternalChadsProfile) {
    return url.toString();
  }

  url.searchParams.set("utm_source", "chads_nfc");
  url.searchParams.set("utm_medium", "phygital_pos");
  url.searchParams.set("utm_campaign", params.storeId);
  url.searchParams.set("utm_content", params.tagCode);
  url.searchParams.set("chads_pid", params.chadsPid);

  return url.toString();
}

export interface WhatsAppBridgeParams {
  whatsappNumber: string;
  claimCode: string;
}

/**
 * Builds the WhatsApp Bridge deep link (`wa.me`) prefilled with the unique
 * tap claim code so `/api/webhooks/whatsapp` can bind the customer's real
 * phone number to `chads_pid` in `identity_graph`.
 */
export function buildWhatsAppBridgeUrl(params: WhatsAppBridgeParams): string {
  const digits = params.whatsappNumber.replace(/\D/g, "");
  const message = `Hola, mi código de beneficio en tienda es: ${params.claimCode}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Resolves the origin for the fast micro-landing (`id.chads.mx` in production,
 * or the incoming request origin in local/preview environments).
 */
export function resolveIdOrigin(requestUrl: string): string {
  const incoming = new URL(requestUrl);
  const configuredDomain = process.env.NEXT_PUBLIC_ID_DOMAIN;

  if (
    configuredDomain &&
    incoming.hostname !== "localhost" &&
    incoming.hostname !== "127.0.0.1" &&
    !incoming.hostname.endsWith(".vercel.app")
  ) {
    return `https://${configuredDomain}`;
  }

  return incoming.origin;
}
