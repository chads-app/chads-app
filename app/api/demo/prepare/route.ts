import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  PLAN_TIERS,
  getPlanConfig,
  type PlanTier,
} from "@/lib/plans/entitlements";
import {
  DEMO_BRIEF_COOKIE,
  buildIndustryDemoLeads,
  extractInitials,
  normalizePhoneDigits,
  sanitizeHexColor,
  type DemoClientBrief,
  type DemoSellerInput,
} from "@/lib/demo/brief";
import {
  isChadsDomainEmail,
  resolveDemoOrgIdForStaff,
  resolveOrCreateSalesRep,
} from "@/lib/demo/sales-rep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PrepareDemoPayload {
  primaryProduct?: string;
  companyName?: string;
  industry?: string;
  brandColor?: string;
  contactName?: string;
  contactRole?: string;
  city?: string;
  phone?: string;
  email?: string;
  websiteUrl?: string;
  ecommercePlatform?: string;
  branches?: string[];
  sellers?: DemoSellerInput[];
  salesId?: string;
  salesRepName?: string;
  startMode?: "acquire" | "dashboard";
}

function normalizeUrl(raw: string | undefined, fallback: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return fallback;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as PrepareDemoPayload | null;
    if (!body) {
      return NextResponse.json({ error: "Payload inválido." }, { status: 400 });
    }

    const primaryProduct: PlanTier = PLAN_TIERS.includes(body.primaryProduct as PlanTier)
      ? (body.primaryProduct as PlanTier)
      : "solo";

    const companyName = (body.companyName ?? "").trim().slice(0, 80) || "Cliente Demo";
    const industry = (body.industry ?? "").trim().slice(0, 60) || "Servicios Comerciales";
    const brandColor = sanitizeHexColor(body.brandColor);
    const contactName = (body.contactName ?? "").trim().slice(0, 80) || "Director Comercial";
    const contactRole = (body.contactRole ?? "").trim().slice(0, 60) || "Dirección Comercial";
    const city = (body.city ?? "").trim().slice(0, 60) || "Monterrey, NL";
    const phone = (body.phone ?? "").trim().slice(0, 30) || "+52 81 2410 8890";
    const phoneDigits = normalizePhoneDigits(phone);
    const phoneE164 = `+${phoneDigits}`;
    const email = (body.email ?? "").trim().slice(0, 100) || `contacto@${companyName.toLowerCase().replace(/[^a-z0-9]/g, "") || "cliente"}.mx`;
    const websiteUrl = normalizeUrl(body.websiteUrl, "https://chads.mx");
    const ecommercePlatform = body.ecommercePlatform === "tiendanube" ? "tiendanube" : "shopify";

    const branches = (Array.isArray(body.branches) ? body.branches : [])
      .map((b) => String(b ?? "").trim().slice(0, 60))
      .filter(Boolean);
    if (branches.length === 0) {
      branches.push(`Flagship ${city.split(",")[0] ?? "Principal"}`, "Showroom Corporativo");
    } else if (branches.length === 1) {
      branches.push(`${companyName} Sucursal 2`);
    }

    const sellers: DemoSellerInput[] = (Array.isArray(body.sellers) ? body.sellers : [])
      .map((s) => ({
        name: String(s?.name ?? "").trim().slice(0, 70),
        role: String(s?.role ?? "").trim().slice(0, 60) || "Ejecutivo Comercial",
        city: String(s?.city ?? "").trim().slice(0, 60) || city,
      }))
      .filter((s) => s.name.length > 0);

    if (sellers.length === 0) {
      sellers.push({ name: contactName, role: contactRole, city });
    }

    let profileHandle = "sofia-chads";
    let teamCardCode = "TM-001";
    let omniTagCode = "CHD-1001";
    let resolvedSalesId = "1";
    let resolvedSalesRepName = "Equipo Chads";
    let resolvedSalesRepEmail = "";

    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
      Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (hasSupabase) {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return NextResponse.json({ error: "Inicia sesión con tu correo @chads.mx." }, { status: 401 });
      }

      const userEmail = (user.email ?? "").trim().toLowerCase();
      if (!isChadsDomainEmail(userEmail)) {
        return NextResponse.json(
          { error: "El entorno Demo es exclusivo para correos corporativos @chads.mx." },
          { status: 403 }
        );
      }

      const [salesRep, orgId] = await Promise.all([
        resolveOrCreateSalesRep(userEmail, user.id),
        resolveDemoOrgIdForStaff(user.id),
      ]);

      if (salesRep) {
        resolvedSalesId = salesRep.salesIdStr;
        resolvedSalesRepName = salesRep.fullName;
        resolvedSalesRepEmail = salesRep.email;
      }

      if (!orgId) {
        return NextResponse.json(
          { error: "No se encontró organización Demo activa." },
          { status: 404 }
        );
      }

      const admin = getSupabaseAdmin();

      // 1. Update Demo Organization
      await admin
        .from("organizations")
        .update({
          name: companyName,
          brand_color: brandColor,
          brand_mark: extractInitials(companyName),
          whatsapp_default_number: phoneE164,
          plan_tier: primaryProduct,
        })
        .eq("id", orgId);

      // 2. Update primary Digital Profile (Chad Free & Chad Solo)
      const { data: existingProfile } = await admin
        .from("digital_profiles")
        .select("id, handle")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      const bioText = `${contactRole} en ${companyName} (${industry}). Conectemos directo por WhatsApp o guarda mi contacto en un toque.`;
      let activeProfileId: string | null = existingProfile?.id ?? null;

      if (existingProfile) {
        profileHandle = existingProfile.handle;
        await admin
          .from("digital_profiles")
          .update({
            display_name: contactName,
            job_title: contactRole,
            company_name: companyName,
            bio: bioText,
            phone,
            whatsapp: phoneDigits,
            email,
            website_url: websiteUrl,
            website_label: `Web ${companyName}`.slice(0, 32),
            accent_color: brandColor,
            banner_style: "gradient",
            lead_capture_enabled: true,
            booking_enabled: true,
            booking_config: {
              mode: "chads",
              externalUrl: "",
              title: `Reunión con ${contactName}`,
              durationMin: 30,
              locationType: "google_meet",
              meetingUrl: "",
              timezone: "America/Mexico_City",
              days: [1, 2, 3, 4, 5],
              startHour: 9,
              endHour: 18,
            },
            is_public: true,
            social_links: [
              { label: "Catálogo / Servicios", url: `${websiteUrl.replace(/\/$/, "")}` },
              { label: "LinkedIn", url: "https://linkedin.com" },
            ],
          })
          .eq("id", existingProfile.id);
      } else {
        const slugHandle = `${companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "demo"}-chads`;
        const { data: insertedProfile } = await admin
          .from("digital_profiles")
          .insert({
            org_id: orgId,
            user_id: user.id,
            handle: slugHandle,
            display_name: contactName,
            job_title: contactRole,
            company_name: companyName,
            bio: bioText,
            phone,
            whatsapp: phoneDigits,
            email,
            website_url: websiteUrl,
            accent_color: brandColor,
            theme_style: "light",
            banner_style: "gradient",
            lead_capture_enabled: true,
            is_public: true,
          })
          .select("id, handle")
          .single();
        if (insertedProfile) {
          activeProfileId = insertedProfile.id;
          profileHandle = insertedProfile.handle;
        }
      }

      // 3. Update Stores / Branches (Omni Chad)
      const { data: existingStores } = await admin
        .from("stores")
        .select("id")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true });

      const storeIds: string[] = [];
      for (let i = 0; i < branches.length; i += 1) {
        const branchName = branches[i];
        const existingStore = existingStores?.[i];
        if (existingStore) {
          await admin
            .from("stores")
            .update({ name: branchName, city })
            .eq("id", existingStore.id);
          storeIds.push(existingStore.id);
        } else {
          const { data: createdStore } = await admin
            .from("stores")
            .insert({ org_id: orgId, name: branchName, city })
            .select("id")
            .single();
          if (createdStore) storeIds.push(createdStore.id);
        }
      }

      // 4. Update NFC Tags (Chad Solo & Omni Chad)
      const { data: existingTags } = await admin
        .from("nfc_tags")
        .select("id, tag_code")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true });

      if (existingTags && existingTags.length > 0) {
        omniTagCode = existingTags[0].tag_code;
        for (let i = 0; i < existingTags.length; i += 1) {
          const seller = sellers[i % sellers.length];
          const targetStoreId = storeIds[i % storeIds.length];
          await admin
            .from("nfc_tags")
            .update({
              staff_name: seller.name,
              ...(targetStoreId ? { store_id: targetStoreId } : {}),
              destination_url: websiteUrl,
              whatsapp_number: phoneE164,
              incentive_title: `Beneficio exclusivo ${companyName}`,
              incentive_code: `${extractInitials(companyName)}10`,
            })
            .eq("id", existingTags[i].id);
        }
      }

      // 5. Update Team Sellers & Cards (Chad Teams)
      const { data: existingSellers } = await admin
        .from("team_sellers")
        .select("id")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true });

      const sellerIds: string[] = [];
      for (let i = 0; i < sellers.length; i += 1) {
        const s = sellers[i];
        const existingSeller = existingSellers?.[i];
        const sellerPayload = {
          full_name: s.name,
          initials: extractInitials(s.name),
          role_title: s.role,
          city: s.city,
          phone_pretty: phone,
          phone_e164: phoneE164,
          whatsapp_number: phoneDigits,
          email,
          catalog_url: websiteUrl,
          note_title: `Atención ${companyName}:`,
          note_text: `${s.role} en ${companyName} (${industry}).`,
          active: true,
        };

        if (existingSeller) {
          await admin
            .from("team_sellers")
            .update(sellerPayload)
            .eq("id", existingSeller.id);
          sellerIds.push(existingSeller.id);
        } else {
          const { data: createdSeller } = await admin
            .from("team_sellers")
            .insert({
              org_id: orgId,
              ...sellerPayload,
            })
            .select("id")
            .single();
          if (createdSeller) sellerIds.push(createdSeller.id);
        }
      }

      const { data: existingCards } = await admin
        .from("team_cards")
        .select("id, tag_code")
        .eq("org_id", orgId)
        .order("created_at", { ascending: true });

      if (existingCards && existingCards.length > 0) {
        teamCardCode = existingCards[0].tag_code;
        for (let i = 0; i < existingCards.length; i += 1) {
          const assignedSellerId = sellerIds[i % sellerIds.length] ?? null;
          await admin
            .from("team_cards")
            .update({
              seller_id: assignedSellerId,
              status: assignedSellerId ? "active" : "unassigned",
              active_event_name: `Reunión ${city.split(",")[0] ?? "México"}`,
            })
            .eq("id", existingCards[i].id);
        }
      }

      // 6. Refresh Demo CRM Leads & HubSpot-style Activities tailored to this prospect's industry
      await admin.from("crm_activities").delete().eq("org_id", orgId);
      await admin.from("crm_leads").delete().eq("org_id", orgId);

      const sampleLeads = buildIndustryDemoLeads({
        companyName,
        industry,
        city,
        contactName,
      });

      const { data: insertedLeads } = await admin
        .from("crm_leads")
        .insert(
          sampleLeads.map((lead, idx) => ({
            org_id: orgId,
            profile_id: activeProfileId,
            team_card_id: existingCards?.[idx % (existingCards?.length || 1)]?.id ?? null,
            seller_id: sellerIds[idx % (sellerIds.length || 1)] ?? null,
            ...lead,
          }))
        )
        .select("id, full_name");

      if (insertedLeads && insertedLeads.length > 0) {
        const nowMs = Date.now();
        const hr = 1000 * 60 * 60;
        const l0 = insertedLeads[0];
        const l1 = insertedLeads[1] ?? l0;
        const l2 = insertedLeads[2] ?? l0;
        const l3 = insertedLeads[3] ?? l0;

        await admin.from("crm_activities").insert([
          {
            org_id: orgId,
            lead_id: l0.id,
            activity_type: "call",
            title: `Llamada de descubrimiento con ${l0.full_name}`,
            body: `Confirmó interés en la solución de ${companyName}. Pidió propuesta económica con tiempos de entrega.`,
            created_by_email: userEmail,
            completed: true,
            completed_at: new Date(nowMs - 2 * hr).toISOString(),
          },
          {
            org_id: orgId,
            lead_id: l0.id,
            activity_type: "task",
            title: `Enviar cotización formal a ${l0.full_name}`,
            body: `Incluir opciones de ${industry} y agendar llamada de cierre.`,
            due_at: new Date(nowMs + 5 * hr).toISOString(),
            completed: false,
            created_by_email: userEmail,
          },
          {
            org_id: orgId,
            lead_id: l1.id,
            activity_type: "whatsapp",
            title: `Seguimiento por WhatsApp enviado a ${l1.full_name}`,
            body: `Se compartió brochure digital de ${companyName} y enlace de Agenda Chads.`,
            completed: true,
            completed_at: new Date(nowMs - 4 * hr).toISOString(),
            created_by_email: userEmail,
          },
          {
            org_id: orgId,
            lead_id: l2.id,
            activity_type: "meeting",
            title: `Reunión de presentación con ${l2.full_name}`,
            body: `Demostración de servicios de ${companyName} por videollamada (30 min).`,
            due_at: new Date(nowMs + 22 * hr).toISOString(),
            completed: false,
            created_by_email: userEmail,
          },
          {
            org_id: orgId,
            lead_id: l3.id,
            activity_type: "note",
            title: `Cierre confirmado · ${l3.full_name}`,
            body: `Contrato aprobado tras seguimiento puntual desde el toque NFC inicial.`,
            completed: true,
            completed_at: new Date(nowMs - 16 * hr).toISOString(),
            created_by_email: userEmail,
          },
        ]);
      }
    }

    const brief: DemoClientBrief = {
      primaryProduct,
      companyName,
      industry,
      brandColor,
      contactName,
      contactRole,
      city,
      phone,
      email,
      websiteUrl,
      ecommercePlatform,
      branches,
      sellers,
      profileHandle,
      teamCardCode,
      omniTagCode,
      salesId: resolvedSalesId,
      salesRepName: resolvedSalesRepName,
      salesRepEmail: resolvedSalesRepEmail,
      preparedAt: new Date().toISOString(),
    };

    // Always start directly at the initial configuration screen of the chosen product
    const nextRoute = getPlanConfig(primaryProduct).defaultRoute;

    const response = NextResponse.json({
      ok: true,
      brief,
      nextRoute,
    });

    response.cookies.set(DEMO_BRIEF_COOKIE, encodeURIComponent(JSON.stringify(brief)), {
      httpOnly: false,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("[api/demo/prepare] Error:", error);
    return NextResponse.json(
      { error: "No pudimos preparar los datos de la demo." },
      { status: 500 }
    );
  }
}
