import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import type { TeamCardRow, TeamCardStatus } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ tag_code: string }>;
}

interface ReassignCardBody {
  sellerId?: string | null;
  status?: TeamCardStatus;
  expoModeDefault?: boolean;
}

const VALID_STATUSES: ReadonlySet<TeamCardStatus> = new Set([
  "active",
  "unassigned",
  "suspended",
]);

/**
 * 1-Click Card Reassignment for Sales Turnover (`PATCH /api/team/cards/[tag_code]/reassign`)
 * Reassigns physical NFC card to a new rep without reprinting or re-encoding the chip.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();
  try {
    const { tag_code: rawTagCode } = await context.params;
    const tagCode = rawTagCode.trim();
    if (!/^[A-Za-z0-9_-]{2,24}$/.test(tagCode)) {
      return NextResponse.json({ error: "tag_code inválido." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as ReassignCardBody | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const updates: Partial<TeamCardRow> = {};

    if (body.sellerId !== undefined) {
      if (body.sellerId === null || body.sellerId === "") {
        updates.seller_id = null;
        if (body.status === undefined) updates.status = "unassigned";
      } else if (isValidUuid(body.sellerId)) {
        updates.seller_id = body.sellerId;
        if (body.status === undefined) updates.status = "active";
      } else {
        return NextResponse.json({ error: "sellerId inválido." }, { status: 400 });
      }
    }

    if (body.status !== undefined) {
      if (!VALID_STATUSES.has(body.status)) {
        return NextResponse.json({ error: "status inválido." }, { status: 400 });
      }
      updates.status = body.status;
    }

    if (typeof body.expoModeDefault === "boolean") {
      updates.expo_mode_default = body.expoModeDefault;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No hay cambios para aplicar." }, { status: 400 });
    }

    const { data: updated, error } = await supabase
      .from("team_cards")
      .update(updates)
      .eq("tag_code", tagCode)
      .select("*")
      .maybeSingle();

    if (error || !updated) {
      metric("team.card.reassigned", 1, {
        outcome: error?.code === "42501" ? "forbidden" : "error",
      });
      return NextResponse.json(
        {
          error:
            error?.code === "42501"
              ? "Solo administradores pueden reasignar tarjetas."
              : "No se pudo reasignar la tarjeta (verifica que el vendedor pertenezca a tu organización).",
        },
        { status: error?.code === "42501" ? 403 : 404 }
      );
    }

    revalidatePath(`/c/${updated.tag_code}`);
    metric("team.card.reassigned", 1, { outcome: "success" });

    return NextResponse.json({
      ok: true,
      card: updated,
      tagCode: updated.tag_code,
      sellerId: updated.seller_id,
      status: updated.status,
      updatedAt: updated.updated_at,
    });
  } finally {
    metric("team.card.reassign.duration_ms", performance.now() - startedAt);
  }
}
