const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLAIM_CODE_RE = /\b(CHADS-[A-Z0-9]{4,12})\b/i;

export function normalizeEmail(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  return EMAIL_RE.test(cleaned) ? cleaned : null;
}

/**
 * Normalizes phone numbers to E.164-like format (+<country><number>).
 * Handles Mexican 10-digit numbers (defaults to +52) and WhatsApp's legacy
 * Mexican mobile prefix `521XXXXXXXXXX` -> `+52XXXXXXXXXX`.
 */
export function normalizePhone(
  raw: string | null | undefined,
  defaultCountryCode = "52"
): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  // WhatsApp Cloud API in Mexico frequently emits 521 + 10-digit mobile number
  if (digits.length === 13 && digits.startsWith("521")) {
    digits = `52${digits.slice(3)}`;
  }

  if (digits.length === 10) {
    return `+${defaultCountryCode}${digits}`;
  }

  return `+${digits}`;
}

/**
 * Generates equivalent phone representations to match across WhatsApp Cloud API,
 * Tiendanube, and Shopify checkout payloads without missing `521` or raw 10-digit formats.
 */
export function buildPhoneLookupVariants(raw: string | null | undefined): string[] {
  const normalized = normalizePhone(raw);
  if (!normalized) return [];

  const digits = normalized.slice(1);
  const variants = new Set<string>([normalized, digits]);

  if (digits.startsWith("52") && digits.length === 12) {
    const local10 = digits.slice(2);
    variants.add(local10);
    variants.add(`+521${local10}`);
    variants.add(`521${local10}`);
  }

  return Array.from(variants);
}

/**
 * Extracts a Chads claim code (e.g. `CHADS-7K9M2X`) from an incoming WhatsApp message.
 */
export function extractClaimCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const match = text.match(CLAIM_CODE_RE);
  return match ? match[1].toUpperCase() : null;
}
