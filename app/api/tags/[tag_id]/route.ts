import crypto from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import type {
  FlowMode,
  NfcCardFinish,
  NfcDeviceType,
  NfcTagRow,
} from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ tag_id: string }>;
}

interface UpdateTagBody {
  store_id?: string;
  staff_name?: string | null;
  flow_mode?: FlowMode;
  destination_url?: string;
  whatsapp_number?: string | null;
  incentive_title?: string | null;
  incentive_code?: string | null;
  device_type?: NfcDeviceType;
  card_finish?: NfcCardFinish;
  is_active?: boolean;
  rotate_signing_secret?: boolean;
}

const VALID_FLOW_MODES: ReadonlySet<FlowMode> = new Set([
  "direct_redirect",
  "incentive_whatsapp",
  "incentive_form",
]);

const VALID_DEVICE_TYPES: ReadonlySet<NfcDeviceType> = new Set([
  "card",
  "keychain",
  "sticker",
]);

const VALID_CARD_FINISHES: ReadonlySet<NfcCardFinish> = new Set([
  "matte_black",
  "chads_orange",
  "frost_white",
]);

/**
 * Dynamic NFC Tag Update (`PATCH /api/tags/[tag_id]`)
 * Updates routing, coupon, cashier, or active status WITHOUT re-encoding the physical NFC chip.
 * Protected by Supabase Auth + PostgreSQL RLS (`nfc_tags_update_org`).
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();

  try {
    const { tag_id: tagId } = await context.params;
    if (!isValidUuid(tagId)) {
      return NextResponse.json({ error: "tag_id inválido." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("tags.updated", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as UpdateTagBody | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
    }

    const updates: Partial<NfcTagRow> = {};

    if (body.store_id !== undefined) {
      if (!isValidUuid(body.store_id)) {
        return NextResponse.json({ error: "store_id inválido." }, { status: 400 });
      }
      updates.store_id = body.store_id;
    }

    if (body.staff_name !== undefined) {
      updates.staff_name = body.staff_name?.trim() || null;
    }

    if (body.flow_mode !== undefined) {
      if (!VALID_FLOW_MODES.has(body.flow_mode)) {
        return NextResponse.json({ error: "flow_mode inválido." }, { status: 400 });
      }
      updates.flow_mode = body.flow_mode;
    }

    if (body.destination_url !== undefined) {
      const raw = body.destination_url.trim();
      try {
        const parsed = new URL(raw);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          throw new Error("Invalid protocol");
        }
        updates.destination_url = parsed.toString();
      } catch {
        return NextResponse.json(
          { error: "URL destino inválida (debe iniciar con https://)." },
          { status: 400 }
        );
      }
    }

    if (body.whatsapp_number !== undefined) {
      updates.whatsapp_number = body.whatsapp_number?.trim() || null;
    }

    if (body.incentive_title !== undefined) {
      updates.incentive_title = body.incentive_title?.trim() || null;
    }

    if (body.incentive_code !== undefined) {
      updates.incentive_code = body.incentive_code?.trim() || null;
    }

    if (body.device_type !== undefined) {
      if (!VALID_DEVICE_TYPES.has(body.device_type)) {
        return NextResponse.json(
          { error: "device_type inválido." },
          { status: 400 }
        );
      }
      updates.device_type = body.device_type;
    }

    if (body.card_finish !== undefined) {
      if (!VALID_CARD_FINISHES.has(body.card_finish)) {
        return NextResponse.json(
          { error: "card_finish inválido." },
          { status: 400 }
        );
      }
      updates.card_finish = body.card_finish;
    }

    if (typeof body.is_active === "boolean") {
      updates.is_active = body.is_active;
    }

    if (body.rotate_signing_secret === true) {
      updates.signing_secret = crypto.randomBytes(16).toString("hex");
      updates.last_counter = 0;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No hay cambios para aplicar." },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabase
      .from("nfc_tags")
      .update(updates)
      .eq("id", tagId)
      .select(
        "id, tag_code, org_id, store_id, staff_name, flow_mode, destination_url, whatsapp_number, incentive_title, incentive_code, device_type, card_finish, is_active, created_at"
      )
      .maybeSingle();

    if (error) {
      const isForbidden = error.code === "42501";
      metric("tags.updated", 1, {
        outcome: isForbidden ? "forbidden" : "db_error",
      });
      return NextResponse.json(
        {
          error: isForbidden
            ? "Sin permisos para modificar este tag."
            : "No se pudo actualizar el tag NFC.",
        },
        { status: isForbidden ? 403 : 500 }
      );
    }

    if (!updated) {
      metric("tags.updated", 1, { outcome: "not_found" });
      return NextResponse.json(
        { error: "Tag NFC no encontrado." },
        { status: 404 }
      );
    }

    revalidateTag(`nfc-tag:${updated.tag_code}`);
    metric("tags.updated", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, tag: updated });
  } catch (error) {
    console.error("[api/tags/[tag_id]] PATCH error:", error);
    metric("tags.updated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al actualizar el tag NFC." },
      { status: 500 }
    );
  } finally {
    metric("tags.update.duration_ms", performance.now() - startedAt);
  }
}

/**
 * RLS-protected NFC Tag Deletion (`DELETE /api/tags/[tag_id]`)
 * Enforces `nfc_tags_delete_admin` policy.
 */
export async function DELETE(_request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();

  try {
    const { tag_id: tagId } = await context.params;
    if (!isValidUuid(tagId)) {
      return NextResponse.json({ error: "tag_id inválido." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("tags.deleted", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const { data: deleted, error } = await supabase
      .from("nfc_tags")
      .delete()
      .eq("id", tagId)
      .select("tag_code")
      .maybeSingle();

    if (error) {
      const isForbidden = error.code === "42501";
      metric("tags.deleted", 1, {
        outcome: isForbidden ? "forbidden" : "db_error",
      });
      return NextResponse.json(
        {
          error: isForbidden
            ? "Solo administradores u owners pueden eliminar tags."
            : "No se pudo eliminar el tag NFC.",
        },
        { status: isForbidden ? 403 : 500 }
      );
    }

    if (deleted?.tag_code) {
      revalidateTag(`nfc-tag:${deleted.tag_code}`);
    }
    metric("tags.deleted", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, deleted_id: tagId });
  } catch (error) {
    console.error("[api/tags/[tag_id]] DELETE error:", error);
    metric("tags.deleted", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al eliminar el tag NFC." },
      { status: 500 }
    );
  } finally {
    metric("tags.delete.duration_ms", performance.now() - startedAt);
  }
}
