/**
 * Chads AppSec Sanitization & Formatting Utilities
 * - Zero Formula Injection on CSV exports (=, +, -, @, \t, \r)
 * - Zero CRLF Injection on RFC 6350 vCard generation
 * - Strict image magic-byte verification for OCR uploads
 */

export function sanitizeCell(raw: unknown, maxLength = 240): string {
  if (raw === null || raw === undefined) return "";
  const cleaned = String(raw)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return cleaned.slice(0, maxLength);
}

/**
 * Neutralizes spreadsheet Formula Injection (=, +, -, @, \t, \r even after leading whitespace)
 * and safely quotes CSV values.
 */
export function sanitizeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  let s = String(raw).replace(/\u0000/g, "");
  if (/^\s*[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Escapes RFC 6350 vCard special characters and strips CR/LF to prevent line injection.
 */
export function escapeVCard(raw: string | null | undefined): string {
  if (!raw) return "";
  return String(raw)
    .replace(/\r\n/g, " ")
    .replace(/[\r\n]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .trim();
}

export function formatMexicoWhatsApp(raw: string | null | undefined): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `52${digits}`;
  return digits;
}

export function getSafeHref(
  url: string | null | undefined,
  fallback: string | null = null
): string | null {
  if (!url) return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    // invalid URL
  }
  return fallback;
}

export function verifyImageMagicBytes(
  buffer: Buffer,
  mimeType: string
): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}
