import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { ChadsLogo } from "@/components/chads-logo";
import type {
  DemoSalesLinkRow,
  SalesRepRow,
  StoreOrderRow,
} from "@/lib/types/database";
import { AdminOrdersClient } from "./admin-orders-client";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/orders");
  }

  const internalSession = await getInternalAdminSession();
  if (!internalSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-polaris-canvas px-4 text-polaris-ink">
        <div className="w-full max-w-md rounded-3xl border border-polaris-border bg-white p-8 text-center shadow-polaris">
          <div className="mb-4 flex justify-center">
            <ChadsLogo variant="lockup" size="sm" />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-polaris-ink">
            Acceso exclusivo equipo interno @chads.mx
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-polaris-muted">
            Tu sesión actual (<strong className="font-mono">{user.email}</strong>
            ) no pertenece al equipo interno autorizado de Chads. El acceso a{" "}
            <strong className="font-mono">admin.chads.mx</strong> requiere
            correo <code className="font-mono">@chads.mx</code> e invitación
            activa.
          </p>
          <div className="mt-6 flex justify-center gap-2.5">
            <Link
              href="/dashboard"
              className="rounded-xl border border-polaris-border px-4 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
            >
              Ir a mi Portal
            </Link>
            <Link
              href="/login?next=/admin/orders"
              className="rounded-xl bg-polaris-ink px-4 py-2 text-xs font-semibold text-white hover:bg-black"
            >
              Cambiar cuenta
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const admin = getSupabaseAdmin();
  const [ordersRes, salesLinksRes, salesRepsRes] = await Promise.all([
    admin
      .from("store_orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("demo_sales_links")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("sales_reps")
      .select("*")
      .order("sales_id", { ascending: true }),
  ]);

  const orders: StoreOrderRow[] = ordersRes.data ?? [];
  const salesLinks: DemoSalesLinkRow[] = salesLinksRes.data ?? [];
  const salesReps: SalesRepRow[] = salesRepsRes.data ?? [];

  return (
    <AdminOrdersClient
      org={{
        id: internalSession.admin.id,
        name: "Chads Back Office",
        slug: "admin.chads.mx",
        planTier: "omni",
        brandColor: "#FF5500",
      }}
      userEmail={internalSession.email}
      mode="live"
      idDomain={process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx"}
      hasEnviaKey={Boolean(process.env.ENVIA_API_KEY)}
      hasEcartKey={Boolean(
        process.env.ECART_PAY_PUBLIC_KEY && process.env.ECART_PAY_PRIVATE_KEY
      )}
      initialOrders={orders}
      initialSalesLinks={salesLinks}
      initialSalesReps={salesReps}
    />
  );
}
