import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { gateway } from "@ai-sdk/gateway";
import { metric } from "@vercel/functions";
import type { LanguageModel } from "ai";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { PlanTier } from "@/lib/plans/entitlements";
import type { AiBillingTier, AiFeatureKey } from "@/lib/types/database";

/**
 * Layer 1 — Included SaaS Configuration AI (fair-use monthly cap by plan).
 * Strictly scoped to configuring profile, NFC tags, booking, CRM & team inside Chads.
 */
export const AI_CONFIG_MONTHLY_QUOTAS: Record<PlanTier, number> = {
  free: 30,
  solo: 200,
  teams: 600,
  omni: 1500,
};

/**
 * Layer 2 — Paid Extra AI Queries Add-on ("Chads AI Pro" · +$149 MXN/mes).
 * Covers public Concierge 24/7, commercial follow-up copywriting, and advanced analytics.
 * Orgs without the add-on get 5 complimentary trial queries per month so they can test it.
 */
export const AI_PRO_TRIAL_QUERIES = 5;
export const AI_PRO_ADDON_MONTHLY_QUERIES = 500;
export const AI_PRO_ADDON_PRICE_MXN = 149;

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";
const ESTIMATED_INPUT_USD_PER_M = 0.25;
const ESTIMATED_OUTPUT_USD_PER_M = 1.5;

export interface ResolvedAiModel {
  model: LanguageModel;
  modelId: string;
  provider: "google-direct" | "vercel-ai-gateway";
}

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

export interface QuotaBucket {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
}

export interface AiQuotaStatus {
  /** Backward-compatible summary for the requested bucket */
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  planTier: PlanTier;
  proAddonActive: boolean;
  extraCredits: number;
  config: QuotaBucket;
  pro: QuotaBucket;
}

function getCurrentMonthStartIso(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  ).toISOString();
}

export async function getOrgAiQuotaStatus(
  orgId: string,
  planTier: PlanTier,
  requestedTier: AiBillingTier = "included_config"
): Promise<AiQuotaStatus> {
  const configLimit =
    AI_CONFIG_MONTHLY_QUOTAS[planTier] ?? AI_CONFIG_MONTHLY_QUOTAS.free;

  try {
    const admin = getSupabaseAdmin();
    const monthStart = getCurrentMonthStartIso();

    const [orgRes, configCountRes, proCountRes] = await Promise.all([
      admin
        .from("organizations")
        .select("ai_pro_addon_active, ai_extra_credits")
        .eq("id", orgId)
        .maybeSingle(),
      admin
        .from("ai_usage_events")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .eq("billing_tier", "included_config")
        .gte("created_at", monthStart),
      admin
        .from("ai_usage_events")
        .select("id", { count: "exact", head: true })
        .eq("org_id", orgId)
        .eq("billing_tier", "paid_addon")
        .gte("created_at", monthStart),
    ]);

    const proAddonActive = Boolean(orgRes.data?.ai_pro_addon_active);
    const extraCredits = Math.max(0, Number(orgRes.data?.ai_extra_credits ?? 0));
    const proLimit =
      (proAddonActive ? AI_PRO_ADDON_MONTHLY_QUERIES : AI_PRO_TRIAL_QUERIES) +
      extraCredits;

    const configUsed = configCountRes.error ? 0 : (configCountRes.count ?? 0);
    const proUsed = proCountRes.error ? 0 : (proCountRes.count ?? 0);

    const config: QuotaBucket = {
      allowed: configUsed < configLimit,
      used: configUsed,
      limit: configLimit,
      remaining: Math.max(0, configLimit - configUsed),
    };

    const pro: QuotaBucket = {
      allowed: proUsed < proLimit,
      used: proUsed,
      limit: proLimit,
      remaining: Math.max(0, proLimit - proUsed),
    };

    const active = requestedTier === "paid_addon" ? pro : config;

    return {
      allowed: active.allowed,
      used: active.used,
      limit: active.limit,
      remaining: active.remaining,
      planTier,
      proAddonActive,
      extraCredits,
      config,
      pro,
    };
  } catch (err) {
    console.warn("[ai-quota] Fallback quota status:", err);
    const config: QuotaBucket = {
      allowed: true,
      used: 0,
      limit: configLimit,
      remaining: configLimit,
    };
    const pro: QuotaBucket = {
      allowed: true,
      used: 0,
      limit: AI_PRO_TRIAL_QUERIES,
      remaining: AI_PRO_TRIAL_QUERIES,
    };
    const active = requestedTier === "paid_addon" ? pro : config;
    return {
      ...active,
      planTier,
      proAddonActive: false,
      extraCredits: 0,
      config,
      pro,
    };
  }
}

export async function recordAiUsage(params: {
  orgId: string;
  userId?: string | null;
  feature: AiFeatureKey;
  billingTier?: AiBillingTier;
  model: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
}): Promise<void> {
  const billingTier: AiBillingTier =
    params.billingTier ??
    (params.feature === "profile_concierge" ||
    params.feature === "crm_followup"
      ? "paid_addon"
      : "included_config");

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
    billing_tier: billingTier,
    model: params.model,
  });
  metric("ai.tokens", totalTokens, {
    feature: params.feature,
    billing_tier: billingTier,
    model: params.model,
  });

  try {
    const admin = getSupabaseAdmin();
    await admin.from("ai_usage_events").insert({
      org_id: params.orgId,
      user_id: params.userId ?? null,
      feature: params.feature,
      billing_tier: billingTier,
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

    const title =
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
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
