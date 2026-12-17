import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Locked down (Nivel 1 — Factory Inventory Control):
 * Customers can no longer self-mint arbitrary NFC tag codes to write onto
 * third-party blank cards. Official Chads cards are issued in `nfc_factory_inventory`
 * and linked via `POST /api/nfc/claim` using serial + 6-character PIN.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    await request.json().catch(() => null);
    metric("solo.card.activated", 1, { outcome: "factory_claim_required" });

    return NextResponse.json(
      {
        error:
          "Solo se pueden activar tarjetas NFC oficiales emitidas por Chads. Ingresa tu código de tarjeta y PIN de 6 dígitos para vincularla.",
        requires_factory_claim: true,
      },
      { status: 403 }
    );
  } finally {
    metric("solo.card.duration_ms", performance.now() - startedAt);
  }
}
