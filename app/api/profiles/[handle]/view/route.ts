import { after, NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HANDLE_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;

interface RouteContext {
  params: Promise<{ handle: string }>;
}

/**
 * Lightweight non-blocking view counter (`POST /api/profiles/[handle]/view`)
 * Called via `navigator.sendBeacon` from `/u/[handle]` so public profile pages
 * can stay 100% Vercel Edge CDN cached while keeping view analytics accurate.
 */
export async function POST(_request: NextRequest, context: RouteContext) {
  const startedAt = performance.now();
  const { handle: rawHandle } = await context.params;
  const handle = rawHandle.trim().toLowerCase();

  if (!HANDLE_RE.test(handle) || handle === "demo") {
    metric("profile.view", 1, { outcome: "ignored" });
    return new NextResponse(null, { status: 204 });
  }

  after(async () => {
    try {
      const supabase = getSupabaseAdmin();
      await supabase.rpc("increment_profile_counter", {
        p_handle: handle,
        p_metric: "views",
      });
    } catch (err) {
      console.error("[profile-view] Counter increment failed:", err);
    }
  });

  metric("profile.view", 1, { outcome: "recorded" });
  metric("profile.view.duration_ms", performance.now() - startedAt);
  return new NextResponse(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
