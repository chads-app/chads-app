import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";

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
      status?: string;
    } | null;

    if (
      !body?.status ||
      !["confirmed", "completed", "cancelled"].includes(body.status)
    ) {
      return NextResponse.json(
        { error: "Estatus inválido (confirmed, completed, cancelled)." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("profile_bookings")
      .update({ status: body.status as "confirmed" | "completed" | "cancelled" })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "No se pudo actualizar la cita." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, booking: data });
  } catch (error) {
    console.error("[api/bookings/[id] PATCH] Error:", error);
    return NextResponse.json(
      { error: "Error interno al actualizar la cita." },
      { status: 500 }
    );
  }
}
