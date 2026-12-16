import { NextRequest, NextResponse } from "next/server";
import { authorizeAiRequest } from "@/lib/ai/auth";
import { resolveGeminiModel } from "@/lib/ai/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const orgId = request.nextUrl.searchParams.get("org_id");
  const auth = await authorizeAiRequest(orgId, {
    skipQuotaCheck: true,
    skipModelCheck: true,
  });

  if (!auth.ok) {
    return auth.response;
  }

  const resolved = resolveGeminiModel();
  return NextResponse.json({
    ok: true,
    configured: Boolean(resolved),
    provider: resolved?.provider ?? null,
    model: resolved?.modelId ?? null,
    quota: auth.ctx.quota,
  });
}
