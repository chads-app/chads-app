import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateStorePayload {
  org_id?: string;
  name?: string;
  city?: string;
  address?: string;
}

/**
 * RLS-protected Store Creation (`POST /api/stores`)
 * Uses the authenticated user's session so PostgreSQL RLS enforces `org_id` membership.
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
      metric("stores.created", 1, { outcome: "unauthorized" });
      return NextResponse.json(
        { error: "Debes iniciar sesión para crear sucursales." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as CreateStorePayload | null;
    if (!body || !isValidUuid(body.org_id) || !body.name?.trim()) {
      metric("stores.created", 1, { outcome: "invalid_payload" });
      return NextResponse.json(
        { error: "org_id válido y nombre de sucursal son requeridos." },
        { status: 400 }
      );
    }

    const { data: store, error } = await supabase
      .from("stores")
      .insert({
        org_id: body.org_id,
        name: body.name.trim(),
        city: body.city?.trim() || null,
        address: body.address?.trim() || null,
      })
      .select("id, name, city, address")
      .single();

    if (error || !store) {
      const isRlsDenied = error?.code === "42501";
      metric("stores.created", 1, {
        outcome: isRlsDenied ? "forbidden" : "db_error",
      });
      return NextResponse.json(
        {
          error: isRlsDenied
            ? "No tienes permisos sobre esta organización."
            : "No se pudo crear la sucursal.",
        },
        { status: isRlsDenied ? 403 : 500 }
      );
    }

    metric("stores.created", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, store }, { status: 201 });
  } catch (error) {
    console.error("[api/stores] Error:", error);
    metric("stores.created", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al crear la sucursal." },
      { status: 500 }
    );
  } finally {
    metric("stores.create.duration_ms", performance.now() - startedAt);
  }
}
