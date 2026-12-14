import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { sanitizeCell } from "@/lib/security/sanitize";
import type { CrmActivityRow } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteParams) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      completed?: boolean;
      title?: string;
      body?: string | null;
      due_at?: string | null;
    } | null;

    if (!body) {
      return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
    }

    const updatePayload: Partial<CrmActivityRow> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body.completed === "boolean") {
      updatePayload.completed = body.completed;
      updatePayload.completed_at = body.completed ? new Date().toISOString() : null;
    }
    if (typeof body.title === "string" && body.title.trim()) {
      updatePayload.title = sanitizeCell(body.title, 160);
    }
    if (body.body !== undefined) {
      updatePayload.body = sanitizeCell(body.body, 1500) || null;
    }
    if (body.due_at !== undefined) {
      if (!body.due_at) {
        updatePayload.due_at = null;
      } else {
        const d = new Date(body.due_at);
        if (!Number.isNaN(d.getTime())) {
          updatePayload.due_at = d.toISOString();
        }
      }
    }

    const { data, error } = await supabase
      .from("crm_activities")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "No se pudo actualizar la actividad." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, activity: data });
  } catch (error) {
    console.error("[api/crm/activities/[id] PATCH] Error:", error);
    return NextResponse.json(
      { error: "Error interno al actualizar actividad." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteParams) {
  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: "ID inválido." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { error } = await supabase
      .from("crm_activities")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: "No se pudo eliminar la actividad." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[api/crm/activities/[id] DELETE] Error:", error);
    return NextResponse.json(
      { error: "Error interno al eliminar actividad." },
      { status: 500 }
    );
  }
}
