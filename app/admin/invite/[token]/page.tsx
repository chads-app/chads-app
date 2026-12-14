import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { hashInviteToken } from "@/lib/admin/internal-auth";
import { ChadsLogo } from "@/components/chads-logo";
import { InviteAcceptClient } from "./invite-accept-client";

export const dynamic = "force-dynamic";

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function AdminInviteAcceptPage({ params }: InvitePageProps) {
  const { token } = await params;
  const rawToken = token.trim();
  const tokenHash = hashInviteToken(rawToken);

  const adminClient = getSupabaseAdmin();
  const { data: invite } = await adminClient
    .from("internal_admin_invites")
    .select("email, role, invited_by_email, expires_at, accepted_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  const isInvalid =
    !invite ||
    Boolean(invite.accepted_at) ||
    Boolean(invite.revoked_at) ||
    new Date(invite.expires_at).getTime() < Date.now();

  if (isInvalid) {
    return (
      <div className="bg-blueprint-grid flex min-h-screen flex-col items-center justify-center px-4 font-lato text-[#111111]">
        <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />
          <div className="mb-4 flex justify-center">
            <ChadsLogo variant="lockup" size="sm" />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-polaris-ink">
            Invitación inválida o expirada
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-polaris-muted">
            Este enlace de acceso interno ya fue utilizado, revocado o superó
            su vigencia de 72 horas. Solicita una nueva invitación a un Super
            Admin de <code className="font-mono">@chads.mx</code>.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-xl bg-polaris-ink px-4 py-2 text-xs font-semibold text-white hover:bg-black"
          >
            Ir a iniciar sesión
          </Link>
        </div>
      </div>
    );
  }

  return (
    <InviteAcceptClient
      token={rawToken}
      email={invite.email}
      role={invite.role}
      invitedBy={invite.invited_by_email}
    />
  );
}
