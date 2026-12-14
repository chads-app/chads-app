import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { sanitizeCell } from "@/lib/security/sanitize";
import type { CrmActivityType } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_TYPES: ReadonlySet<CrmActivityType> = new Set([
  "note",
  "call",
  "whatsapp",
  "email",
  "meeting",
  "task",
  "nfc_tap",
]);

interface CreateActivityBody {
  org_id?: string;
  lead_id?: string | null;
  activity_type?: CrmActivityType;
  title?: string;
  body?: string | null;
  due_at?: string | null;
  completed?: boolean;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const orgId = request.nextUrl.searchParams.get("org_id");
    const leadId = request.nextUrl.searchParams.get("lead_id");

    let query = supabase
      .from("crm_activities")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (orgId && isValidUuid(orgId)) {
      query = query.eq("org_id", orgId);
    }
    if (leadId && isValidUuid(leadId)) {
      query = query.eq("lead_id", leadId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json(
        { error: "No se pudieron cargar las actividades." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, activities: data ?? [] });
  } catch (error) {
    console.error("[api/crm/activities GET] Error:", error);
    return NextResponse.json(
      { error: "Error interno al consultar actividades." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as CreateActivityBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      return NextResponse.json(
        { error: "org_id válido es requerido." },
        { status: 400 }
      );
    }

    const activityType: CrmActivityType =
      body.activity_type && VALID_TYPES.has(body.activity_type)
        ? body.activity_type
        : "note";

    const title = sanitizeCell(body.title, 160);
    if (title.length < 2) {
      return NextResponse.json(
        { error: "Agrega un título o resumen para la actividad." },
        { status: 400 }
      );
    }

    const detail = sanitizeCell(body.body, 1500) || null;
    const leadId = body.lead_id && isValidUuid(body.lead_id) ? body.lead_id : null;

    let dueAt: string | null = null;
    if (body.due_at) {
      const parsed = new Date(body.due_at);
      if (!Number.isNaN(parsed.getTime())) {
        dueAt = parsed.toISOString();
      }
    }

    const completed = Boolean(body.completed);

    const { data: created, error } = await supabase
      .from("crm_activities")
      .insert({
        org_id: body.org_id,
        lead_id: leadId,
        activity_type: activityType,
        title,
        body: detail,
        due_at: dueAt,
        completed,
        completed_at: completed ? new Date().toISOString() : null,
        created_by_email: user.email ?? null,
      })
      .select("*")
      .single();

    if (error || !created) {
      console.error("[api/crm/activities POST] Insert error:", error?.message);
      return NextResponse.json(
        { error: "No se pudo registrar la actividad." },
        { status: 500 }
      );
    }

    // If a task/meeting has a due_at and a linked lead, update next_followup_at for convenience
    if (leadId && dueAt && (activityType === "task" || activityType === "meeting")) {
      await supabase
        .from("crm_leads")
        .update({ next_followup_at: dueAt })
        .eq("id", leadId)
        .eq("org_id", body.org_id);
    }

    return NextResponse.json({ ok: true, activity: created }, { status: 201 });
  } catch (error) {
    console.error("[api/crm/activities POST] Unexpected:", error);
    return NextResponse.json(
      { error: "Error interno al registrar actividad." },
      { status: 500 }
    );
  }
}
