import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { DEMO_ACCOUNT_EMAIL } from "@/lib/demo/brief";

export interface SalesRepProfile {
  salesId: number;
  salesIdStr: string;
  email: string;
  fullName: string;
  stats: {
    linksSent: number;
    ordersCount: number;
    revenueMxn: number;
  };
}

export function isChadsDomainEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return /^[^@\s]+@chads\.mx$/i.test(email.trim());
}

function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "Vendedor";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Finds or auto-registers a @chads.mx sales rep with an auto-incrementing numeric sales_id
 * (1 = erik@chads.mx, 2 = jean.ayala@chads.mx, 3, 4, ...).
 */
export async function resolveOrCreateSalesRep(
  rawEmail: string | null | undefined,
  userId?: string | null
): Promise<SalesRepProfile | null> {
  if (!rawEmail || !isChadsDomainEmail(rawEmail)) {
    return null;
  }

  const email = rawEmail.trim().toLowerCase();

  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!hasSupabase) {
    const fallbackId = email === "erik@chads.mx" ? 1 : email === "jean.ayala@chads.mx" ? 2 : 3;
    return {
      salesId: fallbackId,
      salesIdStr: String(fallbackId),
      email,
      fullName: deriveNameFromEmail(email),
      stats: { linksSent: 0, ordersCount: 0, revenueMxn: 0 },
    };
  }

  const admin = getSupabaseAdmin();

  let { data: rep } = await admin
    .from("sales_reps")
    .select("*")
    .eq("email", email)
    .maybeSingle();

  if (!rep) {
    // Check internal_admins for an existing full_name if available
    const { data: internal } = await admin
      .from("internal_admins")
      .select("full_name")
      .eq("email", email)
      .maybeSingle();

    const fullName = internal?.full_name?.trim() || deriveNameFromEmail(email);

    const { data: inserted, error } = await admin
      .from("sales_reps")
      .insert({
        email,
        full_name: fullName,
        user_id: userId ?? null,
        active: true,
      })
      .select("*")
      .single();

    if (error || !inserted) {
      // Handle race condition on unique email
      const { data: retry } = await admin
        .from("sales_reps")
        .select("*")
        .eq("email", email)
        .maybeSingle();
      rep = retry ?? null;
    } else {
      rep = inserted;
    }
  } else if (userId && !rep.user_id) {
    await admin
      .from("sales_reps")
      .update({ user_id: userId })
      .eq("sales_id", rep.sales_id);
  }

  if (!rep) return null;

  const salesIdStr = String(rep.sales_id);

  // Fetch personal attribution stats for this sales rep
  const [linksRes, ordersRes] = await Promise.all([
    admin
      .from("demo_sales_links")
      .select("id", { count: "exact", head: true })
      .eq("sales_id", salesIdStr),
    admin
      .from("store_orders")
      .select("total_mxn, payment_status")
      .eq("sales_id", salesIdStr),
  ]);

  const orders = ordersRes.data ?? [];
  const revenueMxn = orders.reduce(
    (sum, o) => sum + Number(o.total_mxn ?? 0),
    0
  );

  return {
    salesId: rep.sales_id,
    salesIdStr,
    email: rep.email,
    fullName: rep.full_name,
    stats: {
      linksSent: linksRes.count ?? 0,
      ordersCount: orders.length,
      revenueMxn,
    },
  };
}

/**
 * Resolves the shared Demo organization ID and ensures the authenticated @chads.mx
 * sales rep has membership so RLS-protected dashboard pages work seamlessly on demo.chads.mx.
 */
export async function resolveDemoOrgIdForStaff(
  userId?: string | null
): Promise<string | null> {
  const hasSupabase =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!hasSupabase) return null;

  const admin = getSupabaseAdmin();

  // 1. Prefer the organization explicitly named/slugged as demo
  let demoOrgId: string | null = null;
  const { data: slugOrg } = await admin
    .from("organizations")
    .select("id")
    .ilike("slug", "%demo%")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (slugOrg?.id) {
    demoOrgId = slugOrg.id;
  }

  // 2. Fallback: find demo@chads.mx user's org
  if (!demoOrgId) {
    const { data: usersList } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });
    const demoUser = usersList?.users?.find(
      (u) => (u.email ?? "").toLowerCase() === DEMO_ACCOUNT_EMAIL
    );
    if (demoUser) {
      const { data: mem } = await admin
        .from("organization_members")
        .select("org_id")
        .eq("user_id", demoUser.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      demoOrgId = mem?.org_id ?? null;
    }
  }

  // 3. Ensure this @chads.mx staff member is a member of the demo org
  if (demoOrgId && userId) {
    await admin.from("organization_members").upsert(
      {
        org_id: demoOrgId,
        user_id: userId,
        role: "owner",
      },
      { onConflict: "org_id,user_id" }
    );
  }

  return demoOrgId;
}
