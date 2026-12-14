import crypto from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { InternalAdminRow } from "@/lib/types/database";

const INTERNAL_DOMAIN_REGEX = /^[^@\s]+@chads\.mx$/i;

export function isChadsInternalEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return INTERNAL_DOMAIN_REGEX.test(email.trim().toLowerCase());
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function generateInviteToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(24).toString("base64url");
  return { rawToken, tokenHash: hashInviteToken(rawToken) };
}

export interface VerifiedInternalAdmin {
  userId: string;
  email: string;
  admin: InternalAdminRow;
}

/**
 * Verifies that the current Supabase session belongs to:
 *  1. An authenticated user with an `@chads.mx` email address
 *  2. An ACTIVE row in `public.internal_admins` (invite-only membership)
 *
 * Returns `null` for all customers, uninvited @chads.mx emails, or inactive admins.
 */
export async function getInternalAdminSession(): Promise<VerifiedInternalAdmin | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) return null;

  const email = user.email.trim().toLowerCase();
  if (!isChadsInternalEmail(email)) {
    return null;
  }

  const adminClient = getSupabaseAdmin();
  const { data: admin } = await adminClient
    .from("internal_admins")
    .select("*")
    .ilike("email", email)
    .eq("active", true)
    .maybeSingle();

  if (!admin) {
    return null;
  }

  // Keep user_id linked for audit traceability
  if (!admin.user_id) {
    await adminClient
      .from("internal_admins")
      .update({ user_id: user.id })
      .eq("id", admin.id);
  }

  return {
    userId: user.id,
    email,
    admin,
  };
}
