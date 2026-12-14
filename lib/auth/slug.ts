import crypto from "node:crypto";

export function slugifyBrandName(raw: string): string {
  const base = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return base || `marca-${crypto.randomBytes(2).toString("hex")}`;
}

export function withRandomSlugSuffix(baseSlug: string): string {
  return `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
}
