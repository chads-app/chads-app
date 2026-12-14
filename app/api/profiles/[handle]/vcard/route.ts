import { after, NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ handle: string }>;
}

function escapeVCard(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Generates an RFC 6350 `.vcf` contact card for one-tap native contact saving
 * on iOS and Android from `id.chads.mx/u/[handle]`.
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const { handle: rawHandle } = await context.params;
  const handle = rawHandle.trim().toLowerCase();

  const supabase = getSupabaseAdmin();
  const { data: profile } = await supabase
    .from("digital_profiles")
    .select(
      "handle, display_name, job_title, company_name, phone, email, website_url, bio, is_public"
    )
    .eq("handle", handle)
    .eq("is_public", true)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: "Perfil no encontrado." }, { status: 404 });
  }

  const lines: string[] = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVCard(profile.display_name)}`,
    `N:${escapeVCard(profile.display_name)};;;;`,
  ];

  if (profile.company_name) {
    lines.push(`ORG:${escapeVCard(profile.company_name)}`);
  }
  if (profile.job_title) {
    lines.push(`TITLE:${escapeVCard(profile.job_title)}`);
  }
  if (profile.phone) {
    lines.push(`TEL;TYPE=CELL:${profile.phone.replace(/[^\d+]/g, "")}`);
  }
  if (profile.email) {
    lines.push(`EMAIL;TYPE=INTERNET:${escapeVCard(profile.email)}`);
  }
  if (profile.website_url) {
    lines.push(`URL:${escapeVCard(profile.website_url)}`);
  }
  if (profile.bio) {
    lines.push(`NOTE:${escapeVCard(profile.bio)}`);
  }

  lines.push("END:VCARD");

  after(async () => {
    await supabase.rpc("increment_profile_counter", {
      p_handle: profile.handle,
      p_metric: "vcard",
    });
  });

  metric("profile.vcard.downloaded", 1, { outcome: "success" });

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${profile.handle}.vcf"`,
      "Cache-Control": "no-store",
    },
  });
}
