import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeEmail } from "@/lib/identity/normalize";
import { slugifyBrandName, withRandomSlugSuffix } from "@/lib/auth/slug";
import { getPlanConfig, normalizePlanTier } from "@/lib/plans/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RegisterPayload {
  email?: string;
  password?: string;
  brand_name?: string;
  store_name?: string;
  store_city?: string;
  plan_tier?: string;
  ref_link_id?: string;
}

/**
 * Self-serve B2B Brand Registration (`POST /api/auth/register`)
 *
 * Atomically provisions:
 *  1. Supabase Auth user
 *  2. Tenant `organizations` record (with generated webhook_secret)
 *  3. `organization_members` owner link (activates PostgreSQL RLS by org_id)
 *  4. Initial physical `stores` record
 *  5. Active session cookie via signInWithPassword
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const body = (await request.json().catch(() => null)) as RegisterPayload | null;
    if (!body || typeof body !== "object") {
      metric("auth.register", 1, { outcome: "invalid_json" });
      return NextResponse.json(
        { error: "Solicitud inválida." },
        { status: 400 }
      );
    }

    const email = normalizeEmail(body.email);
    const password = body.password ?? "";
    const brandName = body.brand_name?.trim() ?? "";
    const storeName = body.store_name?.trim() || "Sucursal Principal";
    const storeCity = body.store_city?.trim() || "CDMX";
    const planTier = normalizePlanTier(body.plan_tier ?? "free");

    if (!email) {
      metric("auth.register", 1, { outcome: "invalid_email" });
      return NextResponse.json(
        { error: "Ingresa un correo corporativo válido." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      metric("auth.register", 1, { outcome: "weak_password" });
      return NextResponse.json(
        { error: "La contraseña debe tener al menos 8 caracteres." },
        { status: 400 }
      );
    }

    if (brandName.length < 2) {
      metric("auth.register", 1, { outcome: "invalid_brand" });
      return NextResponse.json(
        { error: "Ingresa el nombre de tu marca (mínimo 2 caracteres)." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();

    // 1. Create Supabase Auth user
    const { data: createdUser, error: userError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { brand_name: brandName },
      });

    if (userError || !createdUser.user) {
      const msg = userError?.message?.toLowerCase() ?? "";
      const isDuplicate =
        msg.includes("already") || msg.includes("registered") || msg.includes("exists");
      metric("auth.register", 1, {
        outcome: isDuplicate ? "email_exists" : "auth_error",
      });
      return NextResponse.json(
        {
          error: isDuplicate
            ? "Ya existe una cuenta registrada con ese correo. Inicia sesión."
            : userError?.message ?? "No se pudo crear la cuenta.",
        },
        { status: isDuplicate ? 409 : 400 }
      );
    }

    const userId = createdUser.user.id;

    // 2. Create organization (retry once with suffix if slug collides)
    const baseSlug = slugifyBrandName(brandName);
    let orgInsert = await admin
      .from("organizations")
      .insert({ name: brandName, slug: baseSlug, plan_tier: planTier })
      .select("id, name, slug, plan_tier")
      .single();

    if (orgInsert.error?.code === "23505") {
      orgInsert = await admin
        .from("organizations")
        .insert({
          name: brandName,
          slug: withRandomSlugSuffix(baseSlug),
          plan_tier: planTier,
        })
        .select("id, name, slug, plan_tier")
        .single();
    }

    if (orgInsert.error || !orgInsert.data) {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      metric("auth.register", 1, { outcome: "org_error" });
      return NextResponse.json(
        { error: "No se pudo inicializar la organización." },
        { status: 500 }
      );
    }

    const org = orgInsert.data;

    // 3 & 4. Link owner membership + create initial store + starter digital profile
    const [memberRes, storeRes] = await Promise.all([
      admin.from("organization_members").insert({
        org_id: org.id,
        user_id: userId,
        role: "owner",
      }),
      admin.from("stores").insert({
        org_id: org.id,
        name: storeName,
        city: storeCity,
      }),
      admin.from("digital_profiles").insert({
        org_id: org.id,
        user_id: userId,
        handle: org.slug,
        display_name: brandName,
        company_name: brandName,
        email,
        accent_color: "#FF5500",
        lead_capture_enabled: planTier !== "free",
        is_public: true,
      }),
    ]);

    if (memberRes.error || storeRes.error) {
      await admin.from("organizations").delete().eq("id", org.id);
      await admin.auth.admin.deleteUser(userId).catch(() => {});
      metric("auth.register", 1, { outcome: "provision_error" });
      return NextResponse.json(
        { error: "Error al aprovisionar membresía y sucursal inicial." },
        { status: 500 }
      );
    }

    // Mark matching demo salesman link as converted if registered via UTM link
    if (body.ref_link_id && /^[0-9a-f-]{36}$/i.test(body.ref_link_id)) {
      await admin
        .from("demo_sales_links")
        .update({
          status: "converted",
          converted_at: new Date().toISOString(),
        })
        .eq("id", body.ref_link_id);
    }

    // 5. Establish authenticated SSR session cookie immediately
    const supabaseServer = await createSupabaseServerClient();
    const { error: signInError } = await supabaseServer.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError) {
      metric("auth.register", 1, { outcome: "created_needs_login" });
      return NextResponse.json(
        {
          ok: true,
          requires_login: true,
          org: { id: org.id, name: org.name, slug: org.slug },
        },
        { status: 201 }
      );
    }

    metric("auth.register", 1, { outcome: "success" });

    return NextResponse.json(
      {
        ok: true,
        org: { id: org.id, name: org.name, slug: org.slug, plan_tier: planTier },
        default_route: getPlanConfig(planTier).defaultRoute,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[auth/register] Unexpected error:", error);
    metric("auth.register", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al registrar tu cuenta." },
      { status: 500 }
    );
  } finally {
    metric("auth.register.duration_ms", performance.now() - startedAt);
  }
}
