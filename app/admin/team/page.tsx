import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { ChadsLogo } from "@/components/chads-logo";
import {
  AdminTeamClient,
  type SafePendingInvite,
} from "./admin-team-client";

export const dynamic = "force-dynamic";

export default async function AdminTeamPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/team");
  }

  const internalSession = await getInternalAdminSession();
  if (!internalSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-polaris-canvas px-4 text-polaris-ink">
        <div className="w-full max-w-md rounded-3xl border border-polaris-border bg-white p-8 text-center shadow-polaris">
          <div className="mb-4 flex justify-center">
            <ChadsLogo variant="lockup" size="sm" />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-polaris-ink">
            Acceso restringido · @chads.mx
          </h1>
          <p className="mt-2 text-xs text-polaris-muted">
            Solo miembros invitados del equipo interno con correo{" "}
            <code className="font-mono">@chads.mx</code> pueden acceder a{" "}
            <code className="font-mono">admin.chads.mx</code>.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-block rounded-xl bg-polaris-ink px-4 py-2 text-xs font-semibold text-white"
          >
            Volver al portal
          </Link>
        </div>
      </div>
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
      .select("id, email, role, invited_by_email, expires_at, created_at")
      .is("accepted_at", null)
      .is("revoked_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <AdminTeamClient
      currentAdmin={internalSession.admin}
      userEmail={internalSession.email}
      initialAdmins={adminsRes.data ?? []}
      initialInvites={(invitesRes.data ?? []) as SafePendingInvite[]}
    />
  );
}
