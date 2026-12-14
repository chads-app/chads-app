import crypto from "node:crypto";

export const SELLER_COOKIE_NAME = "chads_seller_session";
export const SELLER_SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export interface SellerSessionClaims {
  tagCode: string;
  cardId: string;
  sellerId: string;
  orgId: string;
  scope: "seller_field";
  exp: number; // unix seconds
}

function getPinPepper(): string {
  return (
    process.env.SELLER_PIN_PEPPER ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 32) ||
    "chads-dev-pin-pepper-change-me"
  );
}

function getSessionSecret(): string {
  return (
    process.env.SELLER_SESSION_JWT_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "chads-dev-seller-session-secret-change-me"
  );
}

/**
 * Generates a salted scrypt PIN hash (`scrypt$<saltHex>$<derivedHex>`).
 * Never store plaintext seller PINs.
 */
export function hashSellerPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(`${pin}:${getPinPepper()}`, salt, 32)
    .toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time PIN verification via `crypto.timingSafeEqual`.
 */
export function verifySellerPin(pin: string, storedHash: string | null): boolean {
  if (!storedHash || !pin) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(`${pin}:${getPinPepper()}`, salt, 32);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Signs short-lived seller field session claims into a compact HMAC-SHA256 token.
 */
export function signSellerSession(
  payload: Omit<SellerSessionClaims, "scope" | "exp">
): { token: string; expiresAt: string } {
  const exp = Math.floor(Date.now() / 1000) + SELLER_SESSION_TTL_SECONDS;
  const full: SellerSessionClaims = {
    ...payload,
    scope: "seller_field",
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  return {
    token: `${encoded}.${sig}`,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

/**
 * Verifies a seller field session cookie in constant time and checks expiration.
 */
export function verifySellerSession(
  token: string | undefined | null
): SellerSessionClaims | null {
  if (!token) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const claims = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SellerSessionClaims;

    if (
      claims.scope !== "seller_field" ||
      typeof claims.exp !== "number" ||
      claims.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return claims;
  } catch {
    return null;
  }
}
