import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePlanTier, type PlanTier } from "@/lib/plans/entitlements";
import {
  isChadsDomainEmail,
  resolveDemoOrgIdForStaff,
} from "@/lib/demo/sales-rep";
import type {
  EcommercePlatform,
  FlowMode,
  IdentitySource,
} from "@/lib/types/database";

export interface DashboardStoreOption {
  id: string;
  name: string;
  city: string | null;
}

export interface TapLogEntry {
  tapId: string;
  createdAt: string;
  tagId: string;
  tagCode: string;
  storeId: string;
  storeName: string;
  storeCity: string | null;
  staffName: string | null;
  chadsPid: string;
  claimCode: string | null;
  isVerifiedTap: boolean;
  chipCounter: number | null;
  deviceOs: string;
  identitySource: IdentitySource | null;
  identityContact: string | null;
  attributedOrderId: string | null;
  attributedPlatform: EcommercePlatform | null;
  attributedTotalMxn: number | null;
  staffCommissionMxn: number | null;
}

export interface TagPerformanceRow {
  tagId: string;
  tagCode: string;
  storeId: string;
  storeName: string;
  storeCity: string | null;
  staffName: string | null;
  flowMode: FlowMode;
  destinationUrl: string;
  whatsappNumber: string | null;
  incentiveTitle: string | null;
  incentiveCode: string | null;
  isActive: boolean;
  taps: number;
  verifiedTaps: number;
  identitiesCaptured: number;
  conversions: number;
  attributedRevenueMxn: number;
  staffCommissionMxn: number;
}

export interface DashboardProfileSummary {
  handle: string;
  displayName: string;
  jobTitle: string | null;
  companyName: string | null;
  avatarUrl: string | null;
  accentColor: string;
  viewsCount: number;
  vcardDownloadsCount: number;
  leadsCount: number;
  activeCardsCount: number;
  isPublic: boolean;
}

export interface DashboardSnapshot {
  mode: "live" | "demo";
  demoReason?: string;
  userEmail: string | null;
  availableOrgs: Array<{ id: string; name: string; slug: string }>;
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    attributionWindowDays: number;
    commissionRate: number;
    brandColor: string;
    brandLogoUrl: string | null;
    whatsappDefaultNumber: string | null;
  };
  idDomain: string;
  profileSummary: DashboardProfileSummary | null;
  kpis: {
    totalTaps: number;
    verifiedTaps: number;
    verifiedRatePct: number;
    uniqueShoppers: number;
    capturedIdentities: number;
    matchRatePct: number;
    identityBreakdown: {
      whatsappBridge: number;
      webForm: number;
      checkoutPixel: number;
    };
    totalConversions: number;
    attributedRevenueMxn: number;
    totalStaffCommissionMxn: number;
    avgTimeToConvertHours: number;
    phygitalRoiMultiple: number;
  };
  stores: DashboardStoreOption[];
  rows: TagPerformanceRow[];
  recentTaps: TapLogEntry[];
}

export type DashboardLoadResult =
  | { status: "unauthenticated" }
  | { status: "needs_onboarding"; userEmail: string | null }
  | { status: "ready"; snapshot: DashboardSnapshot };

const ESTIMATED_NFC_UNIT_COST_MXN = 180;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function buildDemoSnapshot(reason: string): DashboardSnapshot {
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";
  const stores: DashboardStoreOption[] = [
    { id: "10000000-0000-4000-8000-000000000001", name: "Flagship Roma Norte", city: "CDMX" },
    { id: "10000000-0000-4000-8000-000000000002", name: "Showroom Polanco", city: "CDMX" },
    { id: "10000000-0000-4000-8000-000000000003", name: "Punto Valle San Pedro", city: "Monterrey" },
  ];

  const rows: TagPerformanceRow[] = [
    {
      tagId: "20000000-0000-4000-8000-000000000001",
      tagCode: "CHD-1001",
      storeId: stores[0].id,
      storeName: stores[0].name,
      storeCity: stores[0].city,
      staffName: "Sofía Ramírez",
      flowMode: "incentive_whatsapp",
      destinationUrl: "https://tienda.chadsdemo.mx/coleccion",
      whatsappNumber: "+525512345678",
      incentiveTitle: "10% OFF en tu próxima compra online",
      incentiveCode: "ROMA10",
      isActive: true,
      taps: 412,
      verifiedTaps: 398,
      identitiesCaptured: 268,
      conversions: 47,
      attributedRevenueMxn: 86450,
      staffCommissionMxn: 4322.5,
    },
    {
      tagId: "20000000-0000-4000-8000-000000000002",
      tagCode: "CHD-1002",
      storeId: stores[1].id,
      storeName: stores[1].name,
      storeCity: stores[1].city,
      staffName: "Diego Morales",
      flowMode: "incentive_form",
      destinationUrl: "https://tienda.chadsdemo.mx/nuevos",
      whatsappNumber: null,
      incentiveTitle: "Envío gratis + 10% OFF",
      incentiveCode: "POLANCO10",
      isActive: true,
      taps: 295,
      verifiedTaps: 281,
      identitiesCaptured: 174,
      conversions: 31,
      attributedRevenueMxn: 61890,
      staffCommissionMxn: 3094.5,
    },
  ];

  const totalTaps = rows.reduce((sum, r) => sum + r.taps, 0);
  const verifiedTaps = rows.reduce((sum, r) => sum + r.verifiedTaps, 0);
  const capturedIdentities = rows.reduce((sum, r) => sum + r.identitiesCaptured, 0);
  const totalConversions = rows.reduce((sum, r) => sum + r.conversions, 0);
  const attributedRevenueMxn = rows.reduce((sum, r) => sum + r.attributedRevenueMxn, 0);
  const totalStaffCommissionMxn = rows.reduce((sum, r) => sum + r.staffCommissionMxn, 0);
  const estimatedCost =
    rows.length * ESTIMATED_NFC_UNIT_COST_MXN + totalStaffCommissionMxn;

  return {
    mode: "demo",
    demoReason: reason,
    userEmail: "demo@chads.mx",
    availableOrgs: [
      { id: "00000000-0000-4000-8000-000000000001", name: "Chads Demo Brand", slug: "chads-demo" },
    ],
    org: {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Chads Demo Brand",
      slug: "chads-demo",
      planTier: "omni",
      attributionWindowDays: 14,
      commissionRate: 0.05,
      brandColor: "#FF5500",
      brandLogoUrl: null,
      whatsappDefaultNumber: "+525512345678",
    },
    idDomain,
    profileSummary: {
      handle: "chads-demo",
      displayName: "Chads Demo Brand",
      jobTitle: "Dirección Comercial",
      companyName: "Chads Demo Brand",
      avatarUrl: null,
      accentColor: "#FF5500",
      viewsCount: 148,
      vcardDownloadsCount: 42,
      leadsCount: 38,
      activeCardsCount: rows.length,
      isPublic: true,
    },
    kpis: {
      totalTaps,
      verifiedTaps,
      verifiedRatePct: round2((verifiedTaps / totalTaps) * 100),
      uniqueShoppers: 620,
      capturedIdentities,
      matchRatePct: round2((capturedIdentities / 620) * 100),
      identityBreakdown: {
        whatsappBridge: 268,
        webForm: 174,
        checkoutPixel: 0,
      },
      totalConversions,
      attributedRevenueMxn,
      totalStaffCommissionMxn,
      avgTimeToConvertHours: 24.5,
      phygitalRoiMultiple: round2(attributedRevenueMxn / Math.max(estimatedCost, 1)),
    },
    stores,
    rows,
    recentTaps: [
      {
        tapId: "demo-tap-1",
        createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        tagId: rows[0].tagId,
        tagCode: rows[0].tagCode,
        storeId: rows[0].storeId,
        storeName: rows[0].storeName,
        storeCity: rows[0].storeCity,
        staffName: rows[0].staffName,
        chadsPid: "70a55353-7ddb-4f2e-a5ef-171bf7ee5e90",
        claimCode: "CHADS-9K4M2X",
        isVerifiedTap: true,
        chipCounter: 412,
        deviceOs: "ios",
        identitySource: "whatsapp_bridge",
        identityContact: "+525511223344",
        attributedOrderId: "SHP-88412",
        attributedPlatform: "shopify",
        attributedTotalMxn: 2490,
        staffCommissionMxn: 124.5,
      },
      {
        tapId: "demo-tap-2",
        createdAt: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
        tagId: rows[1].tagId,
        tagCode: rows[1].tagCode,
        storeId: rows[1].storeId,
        storeName: rows[1].storeName,
        storeCity: rows[1].storeCity,
        staffName: rows[1].staffName,
        chadsPid: "a182c44d-c5d9-4b8f-82d6-c62e74cf661c",
        claimCode: "CHADS-FQPDLH",
        isVerifiedTap: true,
        chipCounter: 295,
        deviceOs: "android",
        identitySource: "web_form",
        identityContact: "cliente@ejemplo.mx",
        attributedOrderId: null,
        attributedPlatform: null,
        attributedTotalMxn: null,
        staffCommissionMxn: null,
      },
      {
        tapId: "demo-tap-3",
        createdAt: new Date(Date.now() - 1000 * 60 * 135).toISOString(),
        tagId: rows[0].tagId,
        tagCode: rows[0].tagCode,
        storeId: rows[0].storeId,
        storeName: rows[0].storeName,
        storeCity: rows[0].storeCity,
        staffName: rows[0].staffName,
        chadsPid: "4f21c88e-19a4-47b1-9012-7a8e5d901122",
        claimCode: "CHADS-3P8VRT",
        isVerifiedTap: false,
        chipCounter: null,
        deviceOs: "ios",
        identitySource: null,
        identityContact: null,
        attributedOrderId: null,
        attributedPlatform: null,
        attributedTotalMxn: null,
        staffCommissionMxn: null,
      },
    ],
  };
}

/**
 * Loads the authenticated merchant's dashboard snapshot strictly through
 * Supabase SSR + PostgreSQL Row Level Security (org_id isolation).
 */
export async function loadDashboardForSession(
  requestedOrgSlug?: string
): Promise<DashboardLoadResult> {
  const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return {
      status: "ready",
      snapshot: buildDemoSnapshot(
        "Variables de Supabase aún no configuradas en .env.local."
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { status: "unauthenticated" };
  }

  const hdrs = await headers();
  const host = (hdrs.get("host") ?? "").split(":")[0].toLowerCase();
  const demoDomain = (
    process.env.NEXT_PUBLIC_DEMO_DOMAIN ?? "demo.chads.mx"
  ).toLowerCase();
  const isDemoHost = host === demoDomain;

  let preferredDemoOrgId: string | null = null;
  if (isDemoHost && isChadsDomainEmail(user.email)) {
    preferredDemoOrgId = await resolveDemoOrgIdForStaff(user.id);
  }

  // RLS automatically scopes `organizations` to rows where id IN public.user_org_ids()
  const { data: orgs, error: orgsError } = await supabase
    .from("organizations")
    .select(
      "id, name, slug, plan_tier, attribution_window_days, commission_rate, brand_color, brand_logo_url, whatsapp_default_number"
    )
    .order("created_at", { ascending: true });

  if (orgsError || !orgs || orgs.length === 0) {
    return { status: "needs_onboarding", userEmail: user.email ?? null };
  }

  const normalizedRequested = requestedOrgSlug?.trim().toLowerCase();
  const org =
    (preferredDemoOrgId
      ? orgs.find((o) => o.id === preferredDemoOrgId)
      : null) ??
    (normalizedRequested
      ? orgs.find((o) => o.slug === normalizedRequested)
      : null) ??
    orgs[0];

  const [
    storesRes,
    tagsRes,
    tapsRes,
    identitiesRes,
    conversionsRes,
    profileRes,
    leadsCountRes,
  ] = await Promise.all([
    supabase
      .from("stores")
      .select("id, name, city")
      .eq("org_id", org.id)
      .order("name", { ascending: true }),
    supabase
      .from("nfc_tags")
      .select(
        "id, tag_code, store_id, staff_name, flow_mode, destination_url, whatsapp_number, incentive_title, incentive_code, is_active"
      )
      .eq("org_id", org.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("tap_events")
      .select(
        "id, tag_id, store_id, chads_pid, claim_code, is_verified_tap, chip_counter, device_os, created_at"
      )
      .eq("org_id", org.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("identity_graph")
      .select("chads_pid, email, phone, source")
      .eq("org_id", org.id),
    supabase
      .from("attributed_conversions")
      .select(
        "tag_id, tap_event_id, external_order_id, platform, order_total, staff_commission, time_to_convert_hours"
      )
      .eq("org_id", org.id),
    supabase
      .from("digital_profiles")
      .select(
        "handle, display_name, job_title, company_name, avatar_url, accent_color, views_count, vcard_downloads_count, is_public"
      )
      .eq("org_id", org.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("crm_leads")
      .select("id", { count: "exact", head: true })
      .eq("org_id", org.id),
  ]);

  const stores = storesRes.data ?? [];
  const tags = tagsRes.data ?? [];
  const taps = tapsRes.data ?? [];
  const identities = identitiesRes.data ?? [];
  const conversions = conversionsRes.data ?? [];

  const storeMap = new Map(stores.map((s) => [s.id, s]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const identityByPid = new Map(identities.map((i) => [i.chads_pid, i]));
  const conversionByTapId = new Map(
    conversions.map((c) => [c.tap_event_id, c])
  );
  const identityPidSet = new Set(identities.map((i) => i.chads_pid));
  const uniqueShopperPids = new Set<string>();

  const tapsByTag = new Map<
    string,
    { total: number; verified: number; matchedPids: Set<string> }
  >();

  let verifiedTaps = 0;
  for (const tap of taps) {
    uniqueShopperPids.add(tap.chads_pid);
    if (tap.is_verified_tap) verifiedTaps += 1;

    const entry = tapsByTag.get(tap.tag_id) ?? {
      total: 0,
      verified: 0,
      matchedPids: new Set<string>(),
    };
    entry.total += 1;
    if (tap.is_verified_tap) entry.verified += 1;
    if (identityPidSet.has(tap.chads_pid)) {
      entry.matchedPids.add(tap.chads_pid);
    }
    tapsByTag.set(tap.tag_id, entry);
  }

  const conversionsByTag = new Map<
    string,
    { count: number; revenue: number; commission: number }
  >();

  let attributedRevenueMxn = 0;
  let totalStaffCommissionMxn = 0;
  let totalHours = 0;

  for (const conv of conversions) {
    const revenue = Number(conv.order_total ?? 0);
    const commission = Number(conv.staff_commission ?? 0);
    const hours = Number(conv.time_to_convert_hours ?? 0);

    attributedRevenueMxn += revenue;
    totalStaffCommissionMxn += commission;
    totalHours += hours;

    const entry = conversionsByTag.get(conv.tag_id) ?? {
      count: 0,
      revenue: 0,
      commission: 0,
    };
    entry.count += 1;
    entry.revenue += revenue;
    entry.commission += commission;
    conversionsByTag.set(conv.tag_id, entry);
  }

  const identityBreakdown = {
    whatsappBridge: 0,
    webForm: 0,
    checkoutPixel: 0,
  };
  for (const idRow of identities) {
    if (idRow.source === "whatsapp_bridge") identityBreakdown.whatsappBridge += 1;
    else if (idRow.source === "web_form") identityBreakdown.webForm += 1;
    else if (idRow.source === "checkout_pixel") identityBreakdown.checkoutPixel += 1;
  }

  const rows: TagPerformanceRow[] = tags.map((tag) => {
    const store = storeMap.get(tag.store_id);
    const tapStats = tapsByTag.get(tag.id);
    const convStats = conversionsByTag.get(tag.id);

    return {
      tagId: tag.id,
      tagCode: tag.tag_code,
      storeId: tag.store_id,
      storeName: store?.name ?? "Sucursal",
      storeCity: store?.city ?? null,
      staffName: tag.staff_name,
      flowMode: tag.flow_mode,
      destinationUrl: tag.destination_url,
      whatsappNumber: tag.whatsapp_number,
      incentiveTitle: tag.incentive_title,
      incentiveCode: tag.incentive_code,
      isActive: tag.is_active,
      taps: tapStats?.total ?? 0,
      verifiedTaps: tapStats?.verified ?? 0,
      identitiesCaptured: tapStats?.matchedPids.size ?? 0,
      conversions: convStats?.count ?? 0,
      attributedRevenueMxn: round2(convStats?.revenue ?? 0),
      staffCommissionMxn: round2(convStats?.commission ?? 0),
    };
  });

  const totalTaps = taps.length;
  const uniqueShoppers = uniqueShopperPids.size;
  const capturedIdentities = identities.length;
  const totalConversions = conversions.length;

  const estimatedHardwareAndCommissions =
    Math.max(tags.length, 1) * ESTIMATED_NFC_UNIT_COST_MXN +
    totalStaffCommissionMxn;

  const recentTaps: TapLogEntry[] = taps.slice(0, 200).map((tap) => {
    const tag = tagMap.get(tap.tag_id);
    const store = storeMap.get(tap.store_id);
    const identity = identityByPid.get(tap.chads_pid);
    const conv = conversionByTapId.get(tap.id);

    return {
      tapId: tap.id,
      createdAt: tap.created_at,
      tagId: tap.tag_id,
      tagCode: tag?.tag_code ?? "TAG",
      storeId: tap.store_id,
      storeName: store?.name ?? "Sucursal",
      storeCity: store?.city ?? null,
      staffName: tag?.staff_name ?? null,
      chadsPid: tap.chads_pid,
      claimCode: tap.claim_code,
      isVerifiedTap: tap.is_verified_tap,
      chipCounter: tap.chip_counter,
      deviceOs: tap.device_os,
      identitySource: identity?.source ?? null,
      identityContact: identity?.phone ?? identity?.email ?? null,
      attributedOrderId: conv?.external_order_id ?? null,
      attributedPlatform: conv?.platform ?? null,
      attributedTotalMxn:
        conv !== undefined ? round2(Number(conv.order_total ?? 0)) : null,
      staffCommissionMxn:
        conv !== undefined
          ? round2(Number(conv.staff_commission ?? 0))
          : null,
    };
  });

  const profileRow = profileRes.data ?? null;
  const activeCardsCount = tags.filter((t) => t.is_active).length;
  const profileSummary: DashboardProfileSummary | null = profileRow
    ? {
        handle: profileRow.handle,
        displayName: profileRow.display_name || org.name,
        jobTitle: profileRow.job_title ?? null,
        companyName: profileRow.company_name ?? org.name,
        avatarUrl: profileRow.avatar_url ?? null,
        accentColor: profileRow.accent_color ?? org.brand_color ?? "#FF5500",
        viewsCount: Number(profileRow.views_count ?? 0),
        vcardDownloadsCount: Number(profileRow.vcard_downloads_count ?? 0),
        leadsCount: Number(leadsCountRes.count ?? 0),
        activeCardsCount,
        isPublic: Boolean(profileRow.is_public),
      }
    : null;

  return {
    status: "ready",
    snapshot: {
      mode: "live",
      userEmail: user.email ?? null,
      availableOrgs: orgs.map((o) => ({ id: o.id, name: o.name, slug: o.slug })),
      org: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        planTier: normalizePlanTier(org.plan_tier),
        attributionWindowDays: org.attribution_window_days,
        commissionRate: Number(org.commission_rate ?? 0.05),
        brandColor: org.brand_color ?? "#FF5500",
        brandLogoUrl: org.brand_logo_url ?? null,
        whatsappDefaultNumber: org.whatsapp_default_number ?? null,
      },
      idDomain,
      profileSummary,
      kpis: {
        totalTaps,
        verifiedTaps,
        verifiedRatePct:
          totalTaps > 0 ? round2((verifiedTaps / totalTaps) * 100) : 0,
        uniqueShoppers,
        capturedIdentities,
        matchRatePct:
          uniqueShoppers > 0
            ? round2((capturedIdentities / uniqueShoppers) * 100)
            : 0,
        identityBreakdown,
        totalConversions,
        attributedRevenueMxn: round2(attributedRevenueMxn),
        totalStaffCommissionMxn: round2(totalStaffCommissionMxn),
        avgTimeToConvertHours:
          totalConversions > 0 ? round2(totalHours / totalConversions) : 0,
        phygitalRoiMultiple:
          attributedRevenueMxn > 0
            ? round2(
                attributedRevenueMxn /
                  Math.max(estimatedHardwareAndCommissions, 1)
              )
            : 0,
      },
      stores,
      rows,
      recentTaps,
    },
  };
}
