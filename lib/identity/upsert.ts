import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { IdentityGraphRow, IdentitySource } from "@/lib/types/database";
import { normalizeEmail, normalizePhone } from "@/lib/identity/normalize";

export interface UpsertIdentityInput {
  orgId: string;
  chadsPid: string;
  email?: string | null;
  phone?: string | null;
  source: IdentitySource;
}

/**
 * Progressively enriches `(org_id, chads_pid)` in `identity_graph`.
 * Preserves previously captured email or phone when a newer signal only provides one of them.
 */
export async function upsertIdentityNode(
  input: UpsertIdentityInput
): Promise<IdentityGraphRow> {
  const normalizedEmail = normalizeEmail(input.email);
  const normalizedPhone = normalizePhone(input.phone);

  if (!normalizedEmail && !normalizedPhone) {
    throw new Error("At least one valid email or phone is required.");
  }

  const supabase = getSupabaseAdmin();

  const { data: existing, error: selectError } = await supabase
    .from("identity_graph")
    .select("id, org_id, chads_pid, email, phone, source, updated_at")
    .eq("org_id", input.orgId)
    .eq("chads_pid", input.chadsPid)
    .maybeSingle();

  if (selectError) {
    throw new Error(`Failed to query identity_graph: ${selectError.message}`);
  }

  const mergedEmail = normalizedEmail ?? existing?.email ?? null;
  const mergedPhone = normalizedPhone ?? existing?.phone ?? null;

  const { data: upserted, error: upsertError } = await supabase
    .from("identity_graph")
    .upsert(
      {
        org_id: input.orgId,
        chads_pid: input.chadsPid,
        email: mergedEmail,
        phone: mergedPhone,
        source: input.source,
      },
      { onConflict: "org_id,chads_pid" }
    )
    .select("id, org_id, chads_pid, email, phone, source, updated_at")
    .single();

  if (upsertError || !upserted) {
    throw new Error(
      `Failed to upsert identity_graph: ${upsertError?.message ?? "unknown error"}`
    );
  }

  return upserted;
}
