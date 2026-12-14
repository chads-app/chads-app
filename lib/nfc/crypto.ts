import crypto from "node:crypto";
import type { DeviceOs } from "@/lib/types/database";

const UUID_V4_OR_ANY_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const TAG_CODE_RE = /^[A-Z0-9][A-Z0-9_-]{1,63}$/;

export function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === "string" && UUID_V4_OR_ANY_RE.test(value);
}

export function normalizeTagCode(raw: string): string | null {
  const normalized = raw.trim().toUpperCase();
  return TAG_CODE_RE.test(normalized) ? normalized : null;
}

export function hashUserAgent(userAgent: string): string {
  return crypto
    .createHash("sha256")
    .update(userAgent || "unknown")
    .digest("hex");
}

export function detectDeviceOs(userAgent: string): DeviceOs {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/mac os x|macintosh/.test(ua)) return "macos";
  if (/windows/.test(ua)) return "windows";
  if (/linux/.test(ua)) return "linux";
  return "other";
}

/**
 * Generates a short human-readable bridge code (e.g. CHADS-7K9M2X)
 * for WhatsApp identity resolution without exposing raw UUIDs in chat text.
 */
export function generateClaimCode(): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const bytes = crypto.randomBytes(6);
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `CHADS-${suffix}`;
}

export interface NfcVerificationInput {
  tagCode: string;
  ctrParam: string | null;
  sigParam: string | null;
  secret: string | null;
  lastCounter: number;
}

export interface NfcVerificationResult {
  isVerified: boolean;
  parsedCounter: number | null;
  reason:
    | "verified"
    | "unsigned_static_tag"
    | "missing_secret"
    | "invalid_counter"
    | "replayed_counter"
    | "invalid_signature";
}

/**
 * Validates dynamic NFC chip counter + HMAC signature (?ctr=...&sig=...)
 * to prevent tag cloning or replay attacks at retail checkout counters.
 *
 * Signature payload: HMAC-SHA256(secret, `${tagCode}:${ctr}`)
 * Accepts either full 64-char hex, truncated 16/32-char hex (for compact NDEF URLs),
 * or base64url digest.
 */
export function verifyNfcSignature(
  input: NfcVerificationInput
): NfcVerificationResult {
  const { tagCode, ctrParam, sigParam, secret, lastCounter } = input;

  if (!ctrParam || !sigParam) {
    return {
      isVerified: false,
      parsedCounter: null,
      reason: "unsigned_static_tag",
    };
  }

  // Support decimal or hex counters (e.g. NTAG 424 DNA sends 6-char hex or decimal)
  const trimmedCtr = ctrParam.trim();
  const parsedCounter = /^0x[0-9a-f]+$/i.test(trimmedCtr)
    ? Number.parseInt(trimmedCtr, 16)
    : /^\d+$/.test(trimmedCtr)
      ? Number.parseInt(trimmedCtr, 10)
      : Number.NaN;

  if (!Number.isSafeInteger(parsedCounter) || parsedCounter < 0) {
    return {
      isVerified: false,
      parsedCounter: null,
      reason: "invalid_counter",
    };
  }

  if (parsedCounter <= lastCounter) {
    return {
      isVerified: false,
      parsedCounter,
      reason: "replayed_counter",
    };
  }

  if (!secret) {
    return {
      isVerified: false,
      parsedCounter,
      reason: "missing_secret",
    };
  }

  const normalizedSig = sigParam.trim();
  const payload = `${tagCode}:${trimmedCtr}`;
  const hmac = crypto.createHmac("sha256", secret).update(payload);
  const expectedHex = hmac.digest("hex");
  const expectedBase64Url = Buffer.from(expectedHex, "hex").toString("base64url");

  // Match full/truncated hex (minimum 16 hex chars = 64 bits of MAC security)
  // or full base64url digest using constant-time comparison.
  const candidates: string[] = [expectedHex, expectedBase64Url];
  if (normalizedSig.length === 16 || normalizedSig.length === 32) {
    candidates.push(expectedHex.slice(0, normalizedSig.length));
  }

  const isMatch = candidates.some((expected) => {
    const a = Buffer.from(normalizedSig.toLowerCase(), "utf8");
    const b = Buffer.from(expected.toLowerCase(), "utf8");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });

  if (!isMatch) {
    return {
      isVerified: false,
      parsedCounter,
      reason: "invalid_signature",
    };
  }

  return {
    isVerified: true,
    parsedCounter,
    reason: "verified",
  };
}
