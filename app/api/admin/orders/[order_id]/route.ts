import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { isValidUuid } from "@/lib/nfc/crypto";
import { provisionPaidStoreOrder } from "@/lib/commerce/provision";
import { sanitizeCell } from "@/lib/security/sanitize";
import type {
  StoreFulfillmentStatus,
  StoreOrderRow,
} from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ order_id: string }>;
}

const VALID_FULFILLMENT = new Set<StoreFulfillmentStatus>([
  "pending_payment",
  "to_encode",
  "encoded",
  "shipped",
  "delivered",
  "cancelled",
]);

interface PatchOrderBody {
  action?: "mark_paid";
  fulfillment_status?: StoreFulfillmentStatus;
  notes?: string | null;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { order_id: orderId } = await context.params;
  if (!isValidUuid(orderId)) {
    return NextResponse.json({ error: "order_id inválido." }, { status: 400 });
  }

  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as PatchOrderBody | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const admin = getSupabaseAdmin();

  if (body.action === "mark_paid") {
    const prov = await provisionPaidStoreOrder(orderId);
    if (!prov.ok) {
      return NextResponse.json(
        { error: "Pedido no encontrado." },
        { status: 404 }
      );
    }
    const { data: updated } = await admin
      .from("store_orders")
      .select("*")
      .eq("id", orderId)
      .single();
    metric("admin.order.marked_paid", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, order: updated });
  }

  const updates: Partial<StoreOrderRow> = {};
  if (body.fulfillment_status !== undefined) {
    if (!VALID_FULFILLMENT.has(body.fulfillment_status)) {
      return NextResponse.json(
        { error: "Estatus de surtido inválido." },
        { status: 400 }
      );
    }
    updates.fulfillment_status = body.fulfillment_status;
  }

  if (body.notes !== undefined) {
    updates.notes = body.notes ? sanitizeCell(body.notes, 500) : null;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "Sin cambios para aplicar." },
      { status: 400 }
    );
  }

  const { data: updated, error } = await admin
    .from("store_orders")
    .update(updates)
    .eq("id", orderId)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    metric("admin.order.updated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "No se pudo actualizar el pedido." },
      { status: 404 }
    );
  }

  metric("admin.order.updated", 1, {
    outcome: "success",
    status: updated.fulfillment_status,
  });
  return NextResponse.json({ ok: true, order: updated });
}
