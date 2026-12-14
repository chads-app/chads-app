import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { slugifyBrandName, withRandomSlugSuffix } from "@/lib/auth/slug";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OnboardingPayload {
  brand_name?: string;
  store_name?: string;
  store_city?: string;
}

/**
 * Provisions an organization + owner membership + first store for an
 * authenticated Supabase user who has no organization yet.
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
      metric("auth.onboarding", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as OnboardingPayload | null;
    const brandName = body?.brand_name?.trim() ?? "";
    const storeName = body?.store_name?.trim() || "Sucursal Principal";
    const storeCity = body?.store_city?.trim() || "CDMX";

    if (brandName.length < 2) {
      metric("auth.onboarding", 1, { outcome: "invalid_brand" });
      return NextResponse.json(
        { error: "Ingresa el nombre de tu marca (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const baseSlug = slugifyBrandName(brandName);

    let orgInsert = await admin
      .from("organizations")
      .insert({ name: brandName, slug: baseSlug })
      .select("id, name, slug")
      .single();

    if (orgInsert.error?.code === "23505") {
      orgInsert = await admin
        .from("organizations")
        .insert({ name: brandName, slug: withRandomSlugSuffix(baseSlug) })
        .select("id, name, slug")
        .single();
    }

    if (orgInsert.error || !orgInsert.data) {
      metric("auth.onboarding", 1, { outcome: "org_error" });
      return NextResponse.json(
        { error: "No se pudo crear la organización." },
        { status: 500 }
      );
    }

    const org = orgInsert.data;

    const [memberRes, storeRes] = await Promise.all([
      admin.from("organization_members").insert({
        org_id: org.id,
        user_id: user.id,
        role: "owner",
      }),
      admin.from("stores").insert({
        org_id: org.id,
        name: storeName,
        city: storeCity,
      }),
    ]);

    if (memberRes.error || storeRes.error) {
      await admin.from("organizations").delete().eq("id", org.id);
      metric("auth.onboarding", 1, { outcome: "provision_error" });
      return NextResponse.json(
        { error: "No se pudo completar el onboarding." },
        { status: 500 }
      );
    }

    metric("auth.onboarding", 1, { outcome: "success" });

    return NextResponse.json(
      { ok: true, org: { id: org.id, name: org.name, slug: org.slug } },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/onboarding] Error:", error);
    metric("auth.onboarding", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno durante el onboarding." },
      { status: 500 }
    );
  } finally {
    metric("auth.onboarding.duration_ms", performance.now() - startedAt);
  }
}
