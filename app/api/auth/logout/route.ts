import { NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    metric("auth.logout", 1, { outcome: "success" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[auth/logout] Error:", error);
    metric("auth.logout", 1, { outcome: "error" });
    return NextResponse.json({ error: "Error al cerrar sesión." }, { status: 500 });
  }
}
