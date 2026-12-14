import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { loadDashboardForSession } from "@/lib/dashboard/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * RLS-protected Tap Reads Log API (`GET /api/taps`)
 * Supports live refresh and optional filtering by `tag_code`, `store_id`, `staff`, or `q`.
 */
export async function GET(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const params = request.nextUrl.searchParams;
    const orgSlug = params.get("org") ?? undefined;
    const result = await loadDashboardForSession(orgSlug);

    if (result.status === "unauthenticated") {
      metric("taps.logs.queried", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    if (result.status === "needs_onboarding") {
      metric("taps.logs.queried", 1, { outcome: "no_org" });
      return NextResponse.json({ ok: true, taps: [] });
    }

    const tagCodeFilter = params.get("tag_code")?.trim().toLowerCase() ?? "";
    const storeIdFilter = params.get("store_id")?.trim() ?? "";
    const staffFilter = params.get("staff")?.trim().toLowerCase() ?? "";
    const q = params.get("q")?.trim().toLowerCase() ?? "";

    const filtered = result.snapshot.recentTaps.filter((tap) => {
      if (tagCodeFilter && tap.tagCode.toLowerCase() !== tagCodeFilter) {
        return false;
      }
      if (storeIdFilter && tap.storeId !== storeIdFilter) {
        return false;
      }
      if (staffFilter && (tap.staffName ?? "").toLowerCase() !== staffFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          tap.tagCode,
          tap.storeName,
          tap.storeCity ?? "",
          tap.staffName ?? "",
          tap.claimCode ?? "",
          tap.chadsPid,
          tap.identityContact ?? "",
          tap.attributedOrderId ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    metric("taps.logs.queried", 1, { outcome: "success" });

    return NextResponse.json(
      { ok: true, count: filtered.length, taps: filtered },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[api/taps] Error:", error);
    metric("taps.logs.queried", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error al cargar el log de lecturas." },
      { status: 500 }
    );
  } finally {
    metric("taps.logs.duration_ms", performance.now() - startedAt);
  }
}
