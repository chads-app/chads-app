import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hashInviteToken,
  isChadsInternalEmail,
} from "@/lib/admin/internal-auth";
import { sanitizeCell } from "@/lib/security/sanitize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AcceptInviteBody {
  token?: string;
  fullName?: string;
  password?: string;
}

/**
 * Invite-Only Internal Admin Registration (`POST /api/admin/invite/accept`)
 * Strictly validates single-use SHA-256 token + `@chads.mx` email before
 * creating/activating the Supabase Auth account and granting Back Office access.
 */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as AcceptInviteBody | null;
  const rawToken = (body?.token ?? "").trim();
  const fullName = sanitizeCell(body?.fullName, 100);
  const password = body?.password ?? "";

  if (!rawToken || rawToken.length < 16) {
    return NextResponse.json({ error: "Invitación inválida." }, { status: 400 });
  }
  if (fullName.length < 2) {
    return NextResponse.json(
      { error: "Ingresa tu nombre completo." },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "La contraseña debe tener al menos 8 caracteres." },
      { status: 400 }
    );
  }

  const tokenHash = hashInviteToken(rawToken);
  const adminClient = getSupabaseAdmin();

  const { data: invite } = await adminClient
    .from("internal_admin_invites")
    .select("*")
    .eq("token_hash", tokenHash)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .maybeSingle();

  if (!invite) {
    metric("admin.invite.accepted", 1, { outcome: "invalid_token" });
    return NextResponse.json(
      { error: "Esta invitación ya fue usada, revocada o no existe." },
      { status: 400 }
    );
  }

  if (new Date(invite.expires_at).getTime() < Date.now()) {
    metric("admin.invite.accepted", 1, { outcome: "expired" });
    return NextResponse.json(
      { error: "Esta invitación expiró. Solicita una nueva a un Super Admin." },
      { status: 400 }
    );
  }

  const email = invite.email.trim().toLowerCase();
  if (!isChadsInternalEmail(email)) {
    return NextResponse.json(
      { error: "Solo correos @chads.mx pueden acceder al Back Office." },
      { status: 403 }
    );
  }

  // Create or update Supabase Auth account for this @chads.mx team member
  let authUserId: string | null = null;
  const { data: created, error: createErr } =
    await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        internal_admin: true,
      },
    });

  if (created?.user) {
    authUserId = created.user.id;
  } else if (createErr) {
    // User already exists in Supabase Auth -> update password & confirm
    const { data: listData } = await adminClient.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    const existing = listData?.users?.find(
      (u) => (u.email ?? "").toLowerCase() === email
    );
    if (!existing) {
      metric("admin.invite.accepted", 1, { outcome: "auth_error" });
      return NextResponse.json(
        { error: "No se pudo crear tu cuenta de acceso." },
        { status: 500 }
      );
    }
    const { error: updErr } = await adminClient.auth.admin.updateUserById(
      existing.id,
      {
        password,
        email_confirm: true,
        user_metadata: {
          ...existing.user_metadata,
          full_name: fullName,
          internal_admin: true,
        },
      }
    );
    if (updErr) {
      return NextResponse.json(
        { error: "No se pudo actualizar tu acceso." },
        { status: 500 }
      );
    }
    authUserId = existing.id;
  }

  // Register active internal admin & mark invite consumed
  const nowIso = new Date().toISOString();
  const [adminInsert, inviteConsume] = await Promise.all([
    adminClient.from("internal_admins").upsert(
      {
        email,
        user_id: authUserId,
        full_name: fullName,
        role: invite.role,
        active: true,
        invited_by_email: invite.invited_by_email,
      },
      { onConflict: "email" }
    ),
    adminClient
      .from("internal_admin_invites")
      .update({ accepted_at: nowIso })
      .eq("id", invite.id),
  ]);

  if (adminInsert.error || inviteConsume.error) {
    metric("admin.invite.accepted", 1, { outcome: "db_error" });
    return NextResponse.json(
      { error: "No se pudo completar el registro interno." },
      { status: 500 }
    );
  }

  metric("admin.invite.accepted", 1, { outcome: "success", role: invite.role });
  return NextResponse.json({ ok: true, email });
}
