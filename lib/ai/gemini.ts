import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { gateway } from "@ai-sdk/gateway";
import { metric } from "@vercel/functions";
import type { LanguageModel } from "ai";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { PlanTier } from "@/lib/plans/entitlements";
import type { AiFeatureKey } from "@/lib/types/database";

/**
 * Hard monthly AI action quotas by Chads plan tier.
 * Keeps per-tenant AI spend strictly bounded (<10% of plan MRR).
 */
export const AI_MONTHLY_QUOTAS: Record<PlanTier, number> = {
  free: 15,
  solo: 150,
  teams: 600,
  omni: 2000,
};

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";

// Conservative USD per 1M token reference rates for Flash-Lite cost estimation
const ESTIMATED_INPUT_USD_PER_M = 0.25;
const ESTIMATED_OUTPUT_USD_PER_M = 1.5;

export interface ResolvedAiModel {
  model: LanguageModel;
  modelId: string;
  provider: "google-direct" | "vercel-ai-gateway";
}

/**
 * Resolves the Gemini language model cleanly:
 *  1. Uses direct Google AI Studio when `GEMINI_API_KEY` or `GOOGLE_GENERATIVE_AI_API_KEY` is set
 *     (ideal for free-tier testing in `dev` or BYOK production).
 *  2. Falls back to Vercel AI Gateway (`google/<model>`) when `AI_GATEWAY_API_KEY` or
 *     `VERCEL_OIDC_TOKEN` is available on Vercel deployments.
 */
export function resolveGeminiModel(): ResolvedAiModel | null {
  const configured = (process.env.CHADS_AI_MODEL ?? DEFAULT_GEMINI_MODEL).trim();
  const bareModelId = configured.startsWith("google/")
    ? configured.slice("google/".length)
    : configured;

  const googleApiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

  if (googleApiKey) {
    const google = createGoogleGenerativeAI({ apiKey: googleApiKey });
    return {
      model: google(bareModelId),
      modelId: bareModelId,
      provider: "google-direct",
    };
  }

  if (
    process.env.AI_GATEWAY_API_KEY?.trim() ||
    process.env.VERCEL_OIDC_TOKEN?.trim()
  ) {
    const gatewayModelId = `google/${bareModelId}`;
    return {
      model: gateway(gatewayModelId),
      modelId: gatewayModelId,
      provider: "vercel-ai-gateway",
    };
  }

  return null;
}

export interface AiQuotaStatus {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  planTier: PlanTier;
}

function getCurrentMonthStartIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function getOrgAiQuotaStatus(
  orgId: string,
  planTier: PlanTier
): Promise<AiQuotaStatus> {
  const limit = AI_MONTHLY_QUOTAS[planTier] ?? AI_MONTHLY_QUOTAS.free;

  try {
    const admin = getSupabaseAdmin();
    const { count, error } = await admin
      .from("ai_usage_events")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .gte("created_at", getCurrentMonthStartIso());

    if (error) {
      // Fail open if migration hasn't been applied yet so UI never hard-crashes
      console.warn("[ai-quota] Could not read ai_usage_events:", error.message);
      return { allowed: true, used: 0, limit, remaining: limit, planTier };
    }

    const used = count ?? 0;
    const remaining = Math.max(0, limit - used);
    return {
      allowed: used < limit,
      used,
      limit,
      remaining,
      planTier,
    };
  } catch (err) {
    console.warn("[ai-quota] Unexpected error checking quota:", err);
    return { allowed: true, used: 0, limit, remaining: limit, planTier };
  }
}

export async function recordAiUsage(params: {
  orgId: string;
  userId?: string | null;
  feature: AiFeatureKey;
  model: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
}): Promise<void> {
  const promptTokens = Math.max(0, Math.round(params.inputTokens ?? 0));
  const completionTokens = Math.max(0, Math.round(params.outputTokens ?? 0));
  const totalTokens = Math.max(
    promptTokens + completionTokens,
    Math.round(params.totalTokens ?? 0)
  );
  const estimatedCostUsd = Number(
    (
      (promptTokens / 1_000_000) * ESTIMATED_INPUT_USD_PER_M +
      (completionTokens / 1_000_000) * ESTIMATED_OUTPUT_USD_PER_M
    ).toFixed(6)
  );

  metric("ai.action", 1, {
    feature: params.feature,
    model: params.model,
  });
  metric("ai.tokens", totalTokens, {
    feature: params.feature,
    model: params.model,
  });

  try {
    const admin = getSupabaseAdmin();
    await admin.from("ai_usage_events").insert({
      org_id: params.orgId,
      user_id: params.userId ?? null,
      feature: params.feature,
      model: params.model,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      estimated_cost_usd: estimatedCostUsd,
    });
  } catch (err) {
    console.warn("[ai-usage] Failed to persist ai_usage_event:", err);
  }
}

/**
 * Safely fetches a compact plain-text excerpt from a public HTTPS website
 * for Profile Autofill (blocks localhost / private IPs & caps response size).
 */
export async function fetchPublicWebsiteSnippet(
  rawUrl: string
): Promise<{ url: string; text: string } | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^169\.254\./.test(host)
  ) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "ChadsProfileBot/1.0 (+https://chads.mx)",
        Accept: "text/html,text/plain;q=0.9",
      },
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 80_000);

    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
    const metaDesc =
      html.match(
        /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
      )?.[1] ??
      html.match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i
      )?.[1] ??
      "";

    const cleanedBody = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 2600);

    const text = [
      title ? `Título: ${title}` : "",
      metaDesc ? `Descripción: ${metaDesc}` : "",
      cleanedBody ? `Contenido: ${cleanedBody}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    return text ? { url: parsed.toString(), text } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Lightweight per-instance sliding-window rate limiter for public /u/[handle] Concierge
const conciergeWindowMap = new Map<string, number[]>();
const CONCIERGE_MAX_PER_HOUR = 5;
const ONE_HOUR_MS = 60 * 60 * 1000;

export function checkConciergeRateLimit(key: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const timestamps = (conciergeWindowMap.get(key) ?? []).filter(
    (t) => now - t < ONE_HOUR_MS
  );

  if (timestamps.length >= CONCIERGE_MAX_PER_HOUR) {
    conciergeWindowMap.set(key, timestamps);
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(now);
  conciergeWindowMap.set(key, timestamps);

  // Periodic cleanup to keep memory bounded
  if (conciergeWindowMap.size > 1500) {
    for (const [k, list] of conciergeWindowMap.entries()) {
      const fresh = list.filter((t) => now - t < ONE_HOUR_MS);
      if (fresh.length === 0) conciergeWindowMap.delete(k);
      else conciergeWindowMap.set(k, fresh);
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, CONCIERGE_MAX_PER_HOUR - timestamps.length),
  };
}
