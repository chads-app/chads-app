import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso restringido exclusivamente al equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const admin = getSupabaseAdmin();
  const { data: orders, error } = await admin
    .from("store_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json(
      { error: "No se pudieron cargar los pedidos." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, orders: orders ?? [] });
}
