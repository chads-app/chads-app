import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  generateInviteToken,
  getInternalAdminSession,
  isChadsInternalEmail,
} from "@/lib/admin/internal-auth";
import type { InternalAdminRole } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INVITE_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours

export async function GET() {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const adminClient = getSupabaseAdmin();
  const [adminsRes, invitesRes] = await Promise.all([
    adminClient
      .from("internal_admins")
      .select("*")
      .order("created_at", { ascending: true }),
    adminClient
      .from("internal_admin_invites")
      .select("id, email, role, invited_by_email, expires_at, accepted_at, revoked_at, created_at")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    ok: true,
    admins: adminsRes.data ?? [],
    invites: invitesRes.data ?? [],
  });
}

interface CreateInviteBody {
  email?: string;
  role?: InternalAdminRole;
}

/**
 * Issues a single-use 72h Back Office invite strictly for `@chads.mx` emails.
 * Only `super_admin` members can invite new internal team members.
 */
export async function POST(request: NextRequest) {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  if (session.admin.role !== "super_admin") {
    return NextResponse.json(
      { error: "Solo un Super Admin puede enviar invitaciones al Back Office." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as CreateInviteBody | null;
  const email = (body?.email ?? "").trim().toLowerCase();

  if (!isChadsInternalEmail(email)) {
    metric("admin.invite.created", 1, { outcome: "invalid_domain" });
    return NextResponse.json(
      {
        error:
          "Solo se permiten correos corporativos con dominio @chads.mx (ej. nombre@chads.mx).",
      },
      { status: 400 }
    );
  }

  const role: InternalAdminRole =
    body?.role === "super_admin" ? "super_admin" : "operator";

  const { rawToken, tokenHash } = generateInviteToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();

  const adminClient = getSupabaseAdmin();

  // Revoke any previous pending invites for the same email
  await adminClient
    .from("internal_admin_invites")
    .update({ revoked_at: new Date().toISOString() })
    .ilike("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null);

  const { data: invite, error } = await adminClient
    .from("internal_admin_invites")
    .insert({
      email,
      role,
      token_hash: tokenHash,
      invited_by_email: session.email,
      expires_at: expiresAt,
    })
    .select("id, email, role, invited_by_email, expires_at, created_at")
    .single();

  if (error || !invite) {
    metric("admin.invite.created", 1, { outcome: "db_error" });
    return NextResponse.json(
      { error: "No se pudo generar la invitación." },
      { status: 500 }
    );
  }

  const adminDomain = process.env.NEXT_PUBLIC_ADMIN_DOMAIN ?? "admin.chads.mx";
  const inviteUrl = `https://${adminDomain}/admin/invite/${rawToken}`;

  metric("admin.invite.created", 1, { outcome: "success", role });

  return NextResponse.json(
    {
      ok: true,
      invite,
      inviteUrl,
    },
    { status: 201 }
  );
}
