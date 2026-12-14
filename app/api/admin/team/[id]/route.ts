import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { isValidUuid } from "@/lib/nfc/crypto";
import type { InternalAdminRole } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Update internal admin status/role (PATCH) or revoke pending invite (DELETE).
 * Strictly restricted to `super_admin` members.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const session = await getInternalAdminSession();
  if (!session || session.admin.role !== "super_admin") {
    return NextResponse.json(
      { error: "Solo un Super Admin @chads.mx puede modificar permisos." },
      { status: 403 }
    );
  }

  if (id === session.admin.id) {
    return NextResponse.json(
      { error: "No puedes desactivar tu propia cuenta de Super Admin." },
      { status: 400 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    active?: boolean;
    role?: InternalAdminRole;
  } | null;

  const updates: { active?: boolean; role?: InternalAdminRole } = {};
  if (typeof body?.active === "boolean") updates.active = body.active;
  if (body?.role === "super_admin" || body?.role === "operator") {
    updates.role = body.role;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Sin cambios." }, { status: 400 });
  }

  const adminClient = getSupabaseAdmin();
  const { data: updated, error } = await adminClient
    .from("internal_admins")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error || !updated) {
    return NextResponse.json(
      { error: "No se pudo actualizar el miembro." },
      { status: 404 }
    );
  }

  metric("admin.team.updated", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, admin: updated });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  const session = await getInternalAdminSession();
  if (!session || session.admin.role !== "super_admin") {
    return NextResponse.json(
      { error: "Solo un Super Admin @chads.mx puede revocar invitaciones." },
      { status: 403 }
    );
  }

  const adminClient = getSupabaseAdmin();
  const { error } = await adminClient
    .from("internal_admin_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "No se pudo revocar la invitación." },
      { status: 500 }
    );
  }

  metric("admin.invite.revoked", 1, { outcome: "success" });
  return NextResponse.json({ ok: true, revoked_id: id });
}
