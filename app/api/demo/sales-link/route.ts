import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { PLAN_TIERS, type PlanTier } from "@/lib/plans/entitlements";
import { sanitizeCell } from "@/lib/security/sanitize";
import {
  isChadsDomainEmail,
  resolveOrCreateSalesRep,
} from "@/lib/demo/sales-rep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CreateSalesLinkBody {
  salesId?: string;
  salesRepName?: string;
  clientCompany?: string;
  clientContact?: string;
  clientPhone?: string;
  planTier?: string;
  deliveryChannel?: string;
}

function slugifySalesId(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "sales-demo"
  );
}

/**
 * Registers a salesman UTM acquisition link generated during a demo
 * so admin.chads.mx can audit every link sent and attribute conversions.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as CreateSalesLinkBody | null;
    if (!body) {
      return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
    }

    let salesId = slugifySalesId(body.salesId ?? "");
    let salesRepName = sanitizeCell(body.salesRepName, 80) || null;
    const clientCompany = sanitizeCell(body.clientCompany, 100) || null;
    const clientContact = sanitizeCell(body.clientContact, 100) || null;
    const clientPhone = sanitizeCell(body.clientPhone, 30) || null;
    const planTier: PlanTier = PLAN_TIERS.includes(body.planTier as PlanTier)
      ? (body.planTier as PlanTier)
      : "solo";
    const deliveryChannel = ["copy", "whatsapp", "direct"].includes(
      body.deliveryChannel ?? ""
    )
      ? (body.deliveryChannel as string)
      : "copy";

    const utmSource = "chads_demo";
    const utmMedium = "salesman";
    const companySlug = (clientCompany ?? "cliente")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    const utmCampaign = `demo-${planTier}-${companySlug || "mx"}`;

    const siteDomain = process.env.NEXT_PUBLIC_SITE_DOMAIN ?? "chads.mx";
    const basePath =
      planTier === "free"
        ? `https://${siteDomain}/register`
        : `https://${siteDomain}/store`;

    const buildUrl = (resolvedId: string, resolvedName: string | null, refLinkId?: string) => {
      const url = new URL(basePath);
      url.searchParams.set("plan", planTier);
      url.searchParams.set("sales_id", resolvedId);
      if (resolvedName) url.searchParams.set("sales_name", resolvedName);
      url.searchParams.set("utm_source", utmSource);
      url.searchParams.set("utm_medium", utmMedium);
      url.searchParams.set("utm_campaign", utmCampaign);
      if (clientCompany) url.searchParams.set("company", clientCompany);
      if (refLinkId) url.searchParams.set("ref_link", refLinkId);
      return url.toString();
    };

    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
      Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (!hasSupabase) {
      return NextResponse.json({
        ok: true,
        linkId: null,
        salesId,
        salesRepName,
        checkoutUrl: buildUrl(salesId, salesRepName),
      });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    if (!isChadsDomainEmail(user.email)) {
      return NextResponse.json(
        { error: "Solo vendedores con correo @chads.mx pueden generar ligas de venta." },
        { status: 403 }
      );
    }

    // Authoritatively resolve numeric sales_id (#1, #2, ...) from sales_reps registry
    const rep = await resolveOrCreateSalesRep(user.email, user.id);
    if (rep) {
      salesId = rep.salesIdStr;
      salesRepName = rep.fullName;
    }

    const admin = getSupabaseAdmin();
    const provisionalUrl = buildUrl(salesId, salesRepName);

    const { data: inserted, error } = await admin
      .from("demo_sales_links")
      .insert({
        sales_id: salesId,
        sales_rep_name: salesRepName,
        client_company: clientCompany,
        client_contact: clientContact,
        client_phone: clientPhone,
        plan_tier: planTier,
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        checkout_url: provisionalUrl,
        delivery_channel: deliveryChannel,
        status: "sent",
      })
      .select("id")
      .single();

    if (error || !inserted) {
      console.error("[api/demo/sales-link] Insert error:", error?.message);
      return NextResponse.json({
        ok: true,
        linkId: null,
        salesId,
        salesRepName,
        checkoutUrl: provisionalUrl,
      });
    }

    const finalUrl = buildUrl(salesId, salesRepName, inserted.id);
    await admin
      .from("demo_sales_links")
      .update({ checkout_url: finalUrl })
      .eq("id", inserted.id);

    return NextResponse.json({
      ok: true,
      linkId: inserted.id,
      salesId,
      salesRepName,
      checkoutUrl: finalUrl,
    });
  } catch (error) {
    console.error("[api/demo/sales-link] Error:", error);
    return NextResponse.json(
      { error: "No pudimos generar la liga UTM de vendedor." },
      { status: 500 }
    );
  }
}
