import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { normalizeEmail, normalizePhone } from "@/lib/identity/normalize";
import { hasPlanFeature, normalizePlanTier } from "@/lib/plans/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateLeadPayload {
  org_id?: string;
  full_name?: string;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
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

function parseOptionalIsoDate(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

function parseOptionalDealValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 999999999) return null;
  return Math.round(num * 100) / 100;
}

/**
 * RLS-protected Mini CRM Leads API (`GET / POST /api/crm/leads`)
 */
export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const orgId = request.nextUrl.searchParams.get("org_id");
  const query = supabase
    .from("crm_leads")
    .select("*")
    .order("created_at", { ascending: false });

  const { data: leads, error } = isValidUuid(orgId)
    ? await query.eq("org_id", orgId)
    : await query;

  if (error) {
    return NextResponse.json(
      { error: "No se pudieron cargar los contactos." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, leads: leads ?? [] });
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as CreateLeadPayload | null;
    if (!body || !isValidUuid(body.org_id) || !body.full_name?.trim()) {
      return NextResponse.json(
        { error: "org_id válido y nombre del contacto son requeridos." },
        { status: 400 }
      );
    }

    const { data: org } = await supabase
      .from("organizations")
      .select("plan_tier")
      .eq("id", body.org_id)
      .maybeSingle();

    if (!org || !hasPlanFeature(normalizePlanTier(org.plan_tier), "miniCrm")) {
      metric("crm.lead.created", 1, { outcome: "plan_locked" });
      return NextResponse.json(
        { error: "El Mini CRM requiere plan Chad Solo o superior." },
        { status: 403 }
      );
    }

    const { data: lead, error } = await supabase
      .from("crm_leads")
      .insert({
        org_id: body.org_id,
        full_name: body.full_name.trim().slice(0, 120),
        email: normalizeEmail(body.email),
        phone: normalizePhone(body.phone),
        company: body.company?.trim().slice(0, 100) || null,
        notes: body.notes?.trim().slice(0, 1000) || null,
        next_followup_at: parseOptionalIsoDate(body.next_followup_at),
        tags: sanitizeTags(body.tags),
        deal_value: parseOptionalDealValue(body.deal_value),
        stage: "new",
        source: "manual",
      })
      .select("*")
      .single();

    if (error || !lead) {
      metric("crm.lead.created", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo guardar el contacto." },
        { status: 500 }
      );
    }

    metric("crm.lead.created", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, lead }, { status: 201 });
  } finally {
    metric("crm.lead.create.duration_ms", performance.now() - startedAt);
  }
}
