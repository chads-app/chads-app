import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * OAuth PKCE Callback (`GET /auth/callback`)
 *
 * Exchanges Google / Microsoft / Apple OAuth authorization codes for an
 * authenticated Supabase SSR session, then routes returning brands to
 * `/dashboard` and new OAuth sign-ups to `/onboarding`.
 */
export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/dashboard";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/dashboard";

  if (!code) {
    metric("auth.oauth.callback", 1, { outcome: "missing_code" });
    return NextResponse.redirect(`${origin}/login?error=oauth_missing_code`);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError) {
      console.error("[auth/callback] exchangeCodeForSession failed:", exchangeError.message);
      metric("auth.oauth.callback", 1, { outcome: "exchange_error" });
      return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
    }

    // Check whether the user already belongs to an organization under RLS
    const { data: orgs } = await supabase
      .from("organizations")
      .select("id")
      .limit(1);

    const hasOrg = Boolean(orgs && orgs.length > 0);
    metric("auth.oauth.callback", 1, {
      outcome: hasOrg ? "existing_member" : "new_onboarding",
    });

    const targetPath = hasOrg ? safeNext : "/onboarding";
    return NextResponse.redirect(`${origin}${targetPath}`);
  } catch (error) {
    console.error("[auth/callback] Unexpected error:", error);
    metric("auth.oauth.callback", 1, { outcome: "error" });
    return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
  } finally {
    metric("auth.oauth.duration_ms", performance.now() - startedAt);
  }
}
