import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { ChadsLogo } from "@/components/chads-logo";
import type { NfcFactoryInventoryRow } from "@/lib/types/database";
import { AdminInventoryClient } from "./admin-inventory-client";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/inventory");
  }

  const internalSession = await getInternalAdminSession();
  if (!internalSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 text-[#111111]">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
          <div className="mb-4 flex justify-center">
            <ChadsLogo variant="lockup" size="sm" />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-black text-[#111111]">
            Acceso exclusivo equipo interno @chads.mx
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Tu sesión (<strong className="font-mono">{user.email}</strong>) no
            pertenece al equipo interno autorizado de Chads.
          </p>
          <div className="mt-6 flex justify-center gap-2.5">
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-[#111111] hover:bg-slate-50"
            >
              Ir a mi Portal
            </Link>
            <Link
              href="/login?next=/admin/inventory"
              className="rounded-xl bg-[#111111] px-4 py-2 text-xs font-bold text-white hover:bg-black"
            >
              Cambiar cuenta
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const admin = getSupabaseAdmin();
  const { data } = await admin
    .from("nfc_factory_inventory")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  const items: NfcFactoryInventoryRow[] = data ?? [];
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";

  return (
    <AdminInventoryClient
      initialItems={items}
      userEmail={internalSession.email}
      idDomain={idDomain}
    />
  );
}
