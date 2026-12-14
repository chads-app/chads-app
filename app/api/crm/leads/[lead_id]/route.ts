import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { normalizeEmail, normalizePhone } from "@/lib/identity/normalize";
import type { CrmLeadRow, CrmLeadStage } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_STAGES: ReadonlySet<CrmLeadStage> = new Set([
  "new",
  "contacted",
  "followup",
  "won",
  "lost",
]);

interface RouteContext {
  params: Promise<{ lead_id: string }>;
}

interface PatchLeadBody {
  full_name?: string;
  email?: string | null;
  phone?: string | null;
  stage?: CrmLeadStage;
  notes?: string | null;
  company?: string | null;
  next_followup_at?: string | null;
  tags?: string[];
  deal_value?: number | null;
}

function sanitizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item === "string") {
      const clean = item.trim().slice(0, 32);
      if (clean) unique.add(clean);
    }
    if (unique.size >= 8) break;
  }
  return Array.from(unique);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { lead_id: leadId } = await context.params;
  if (!isValidUuid(leadId)) {
    return NextResponse.json({ error: "lead_id inválido." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as PatchLeadBody | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const updates: Partial<CrmLeadRow> = {};

  if (body.full_name !== undefined) {
    const trimmed = body.full_name.trim().slice(0, 120);
    if (!trimmed) {
      return NextResponse.json(
        { error: "El nombre del contacto no puede estar vacío." },
        { status: 400 }
      );
    }
    updates.full_name = trimmed;
  }

  if (body.email !== undefined) {
    updates.email = body.email ? normalizeEmail(body.email) : null;
  }

  if (body.phone !== undefined) {
    updates.phone = body.phone ? normalizePhone(body.phone) : null;
  }

  if (body.stage !== undefined) {
    if (!VALID_STAGES.has(body.stage)) {
      return NextResponse.json({ error: "Etapa inválida." }, { status: 400 });
    }
    updates.stage = body.stage;
  }

  if (body.notes !== undefined) {
    updates.notes = body.notes?.trim().slice(0, 1000) || null;
  }

  if (body.company !== undefined) {
    updates.company = body.company?.trim().slice(0, 100) || null;
  }

  if (body.next_followup_at !== undefined) {
    if (body.next_followup_at === null || body.next_followup_at === "") {
      updates.next_followup_at = null;
    } else {
      const parsed = new Date(body.next_followup_at);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Fecha de seguimiento inválida." },
          { status: 400 }
        );
      }
      updates.next_followup_at = parsed.toISOString();
    }
  }

  if (body.tags !== undefined) {
    updates.tags = sanitizeTags(body.tags);
  }

  if (body.deal_value !== undefined) {
    if (body.deal_value === null) {
      updates.deal_value = null;
    } else {
      const num = Number(body.deal_value);
      if (!Number.isFinite(num) || num < 0 || num > 999999999) {
        return NextResponse.json(
          { error: "Monto estimado inválido." },
          { status: 400 }
        );
      }
      updates.deal_value = Math.round(num * 100) / 100;
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No hay cambios para aplicar." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await supabase
    .from("crm_leads")
    .update(updates)
    .eq("id", leadId)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    metric("crm.lead.updated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "No se pudo actualizar el contacto." },
      { status: error?.code === "42501" ? 403 : 404 }
    );
  }

  metric("crm.lead.updated", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, lead: updated });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { lead_id: leadId } = await context.params;
  if (!isValidUuid(leadId)) {
    return NextResponse.json({ error: "lead_id inválido." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { error } = await supabase.from("crm_leads").delete().eq("id", leadId);
  if (error) {
    metric("crm.lead.deleted", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "No se pudo eliminar el contacto." },
      { status: 500 }
    );
  }

  metric("crm.lead.deleted", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, deleted_id: leadId });
}
