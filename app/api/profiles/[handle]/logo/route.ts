import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ handle: string }>;
}

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/;

/**
 * Serves the organization's uploaded logo for a digital profile (`GET /api/profiles/[handle]/logo`)
 * so Gmail, Outlook, and Apple Mail email signatures can load it from a real HTTPS URL.
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { handle: rawHandle } = await context.params;
  const handle = rawHandle.trim().toLowerCase();
  if (!handle) {
    return new NextResponse(null, { status: 404 });
  }

  const supabase = getSupabaseAdmin();
  const { data: profile } = await supabase
    .from("digital_profiles")
    .select("org_id, avatar_url")
    .eq("handle", handle)
    .maybeSingle();

  if (!profile) {
    return new NextResponse(null, { status: 404 });
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("brand_logo_url")
    .eq("id", profile.org_id)
    .maybeSingle();

  const source = org?.brand_logo_url?.trim() || profile.avatar_url?.trim() || "";
  if (!source) {
    return new NextResponse(null, { status: 404 });
  }

  const match = source.match(DATA_URL_RE);
  if (match) {
    const contentType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
    const bytes = Buffer.from(match[2], "base64");
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  }

  if (/^https?:\/\//i.test(source)) {
    return NextResponse.redirect(source, 302);
  }

  return new NextResponse(null, { status: 404 });
}
