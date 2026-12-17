import crypto from "node:crypto";
import type { PlanTier } from "@/lib/plans/entitlements";

const PIN_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generates an unambiguous 6-character uppercase activation PIN
 * (excludes 0/O/1/I so customers can read it cleanly from printed packaging).
 */
export function generateActivationPin(): string {
  const bytes = crypto.randomBytes(6);
  let pin = "";
  for (let i = 0; i < 6; i += 1) {
    pin += PIN_ALPHABET[bytes[i] % PIN_ALPHABET.length];
  }
  return pin;
}

/**
 * Generates a factory NFC tag code matching the Chads prefix convention.
 */
export function generateFactoryTagCode(planTier: PlanTier): string {
  const prefix =
    planTier === "teams" ? "TM" : planTier === "omni" ? "CHD" : "SOLO";
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${suffix}`;
}

export function normalizeActivationPin(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function verifyActivationPin(expectedPin: string, providedPin: string): boolean {
  const a = Buffer.from(normalizeActivationPin(expectedPin), "utf8");
  const b = Buffer.from(normalizeActivationPin(providedPin), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
