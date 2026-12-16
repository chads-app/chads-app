"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Contact2,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  UserPlus,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import type { PlanTier } from "@/lib/plans/entitlements";

interface QuotaBucket {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
}

export interface AgentQuotaPayload {
  planTier: PlanTier;
  proAddonActive: boolean;
  extraCredits: number;
  config: QuotaBucket;
  pro: QuotaBucket;
}

interface CommandLead {
  id: string;
  full_name: string;
  company: string | null;
  phone: string | null;
  stage: string;
}

interface CommandPlan {
  intent:
    | "update_profile"
    | "update_nfc_tag"
    | "update_booking"
    | "create_lead"
    | "update_lead_stage"
    | "search_saas"
    | "navigate"
    | "pro_query"
    | "out_of_scope";
  reply: string;
  proposed_profile_patch: {
    display_name: string | null;
    job_title: string | null;
    company_name: string | null;
    bio: string | null;
    phone: string | null;
    whatsapp: string | null;
    website_url: string | null;
    theme_style: "light" | "dark" | "brand" | null;
    accent_color: string | null;
    ai_concierge_enabled: boolean | null;
  } | null;
  proposed_tag_patch: {
    tag_code: string;
    destination_url: string | null;
    flow_mode: "direct_redirect" | "incentive_whatsapp" | "incentive_form" | null;
    is_active: boolean | null;
  } | null;
  proposed_booking_patch: {
    booking_enabled: boolean | null;
    title: string | null;
    duration_min: number | null;
    start_hour: number | null;
    end_hour: number | null;
  } | null;
  proposed_lead: {
    full_name: string;
    phone: string | null;
    email: string | null;
    company: string | null;
    notes: string | null;
  } | null;
  proposed_lead_stage: {
    lead_id: string;
    lead_name: string;
    stage: "new" | "contacted" | "followup" | "won" | "lost";
  } | null;
  whatsapp_draft: {
    lead_id: string | null;
    recipient_name: string;
    phone: string | null;
    message: string;
  } | null;
  target_route: string | null;
}

export interface AgentHubSnapshot {
  profile: {
    handle: string;
    displayName: string;
    themeStyle: string;
    bookingEnabled: boolean;
    aiConciergeEnabled: boolean;
  } | null;
  tags: Array<{
    tagCode: string;
    destinationUrl: string;
    flowMode: string;
    isActive: boolean;
  }>;
  leadsCount: number;
  newLeadsCount: number;
}

const SAAS_QUICK_PROMPTS = [
  {
    label: "Pulir mi bio y tema oscuro",
    prompt: "Cambia el tema de mi tarjeta a oscuro y mejora mi bio para que suene más ejecutiva",
    Icon: UserCircle2,
  },
  {
    label: "Configurar mi tarjeta NFC",
    prompt: "Muéstrame cómo está configurada mi tarjeta NFC y qué puedo cambiarle",
    Icon: CreditCard,
  },
  {
    label: "Activar agenda L–V",
    prompt: "Activa mi agenda de reuniones de 30 minutos de 10:00 a 18:00",
    Icon: Calendar,
  },
  {
    label: "Revisar leads nuevos",
    prompt: "¿Qué leads nuevos tengo sin contactar en mi CRM?",
    Icon: Contact2,
  },
];

export function ChadsAgentWorkspace({
  org,
  userEmail,
  mode,
  idDomain,
  initialQuota,
  snapshot,
}: {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
  };
  userEmail: string | null;
  mode: "live" | "demo";
  idDomain: string;
  initialQuota: AgentQuotaPayload;
  snapshot: AgentHubSnapshot;
}) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [quota, setQuota] = useState<AgentQuotaPayload>(initialQuota);
  const [result, setResult] = useState<{
    plan: CommandPlan;
    matched_leads: CommandLead[];
    whatsapp_url: string | null;
    requires_addon: boolean;
    billing_tier?: "included_config" | "paid_addon";
  } | null>(null);

  async function runPrompt(rawText: string) {
    const clean = rawText.trim();
    if (clean.length < 2) return;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    setResult(null);

    try {
      const res = await fetch("/api/ai/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ org_id: org.id, prompt: clean }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        plan?: CommandPlan;
        matched_leads?: CommandLead[];
        whatsapp_url?: string | null;
        requires_addon?: boolean;
        billing_tier?: "included_config" | "paid_addon";
        quota?: AgentQuotaPayload;
      };

      if (payload.quota) setQuota(payload.quota);
      if (!res.ok || !payload.plan) {
        setError(payload.error ?? "No pudimos procesar tu instrucción.");
        return;
      }

      setResult({
        plan: payload.plan,
        matched_leads: payload.matched_leads ?? [],
        whatsapp_url: payload.whatsapp_url ?? null,
        requires_addon: Boolean(payload.requires_addon),
        billing_tier: payload.billing_tier,
      });
    } catch {
      setError("Error de red al conectar con el Agente Chads.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runPrompt(prompt);
  }

  async function executeAction(execute: Record<string, unknown>) {
    setExecuting(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ org_id: org.id, execute }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "No se pudo aplicar el cambio.");
        return;
      }
      setSuccessMsg(payload.message ?? "Cambio aplicado en tu cuenta.");
      router.refresh();
    } catch {
      setError("Error de red al ejecutar la configuración.");
    } finally {
      setExecuting(false);
    }
  }

  async function copyDraft(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  const profilePatchEntries = result?.plan.proposed_profile_patch
    ? Object.entries(result.plan.proposed_profile_patch).filter(
        ([, v]) => v !== null && v !== undefined && v !== ""
      )
    : [];

  return (
    <PolarisShell
      activeNav="assistant"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Agente Chads"
      headerMeta="Centro operativo IA"
      headerStatus="Incluido"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Transparency Strip: Included SaaS Config vs Paid Extra AI */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD6C2] bg-[#FFF5F0] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
              <Sparkles className="h-3 w-3 text-[#FF5500]" />
              Centro Agéntico · Solo configuración de Chads
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-[-0.03em] text-[#111111] sm:text-[28px]">
              ¿Qué quieres configurar hoy en tu Chads?
            </h1>
            <p className="mt-1 text-[13.5px] text-[#334155]">
              Opera tu perfil digital, tarjetas NFC, agenda y CRM en lenguaje natural. Sin menús complejos.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Configuración SaaS
              </p>
              <p className="font-mono text-[13px] font-bold text-[#111111]">
                {quota.config.used}/{quota.config.limit}{" "}
                <span className="font-sans text-[11px] font-semibold text-emerald-700">
                  incluida
                </span>
              </p>
            </div>

            <Link
              href="/dashboard/plans#ai-pro"
              className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs transition-colors hover:border-[#FF5500]"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Consultas Extra IA
              </p>
              <p className="font-mono text-[13px] font-bold text-[#111111]">
                {quota.pro.used}/{quota.pro.limit}{" "}
                <span className="font-sans text-[11px] font-bold text-[#FF5500]">
                  {quota.proAddonActive ? "Pro activo" : "+$149/mes"}
                </span>
              </p>
            </Link>
          </div>
        </div>

        {/* Central Agentic Command Card */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.14)] sm:p-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-2.5 focus-within:border-[#FF5500] focus-within:bg-white sm:flex-row sm:items-center">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={400}
                placeholder="Ej. Cambia el destino de SOLO-5EFA87 a mi tienda, pon mi tarjeta en modo oscuro o registra un lead…"
                className="w-full bg-transparent px-2.5 py-2 text-[14.5px] text-[#111111] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || prompt.trim().length < 2}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-5 py-2.5 text-[13.5px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(255,85,0,0.65)] transition-all hover:bg-[#C2410C] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {loading ? "Analizando…" : "Ejecutar"}
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {SAAS_QUICK_PROMPTS.map(({ label, prompt: q, Icon }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setPrompt(q);
                    void runPrompt(q);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-left text-[12px] font-bold text-[#334155] transition-all hover:border-[#FF5500]/50 hover:bg-[#FFF5F0] hover:text-[#111111]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#FF5500]" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </form>

          {error ? (
            <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-medium text-red-700">
              {error}
            </div>
          ) : null}

          {successMsg ? (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          ) : null}

          {/* Agent Response & 1-Click Confirmation Surface */}
          {result ? (
            <div className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[14px] font-medium leading-relaxed text-[#111111]">
                  {result.plan.reply}
                </p>
                {result.plan.intent === "out_of_scope" ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10.5px] font-bold text-[#334155]">
                    <ShieldCheck className="h-3 w-3" />
                    Solo Chads
                  </span>
                ) : result.billing_tier === "paid_addon" ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#111111] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                    <Sparkles className="h-3 w-3 text-[#FF5500]" />
                    Consulta Extra
                  </span>
                ) : null}
              </div>

              {/* Paid Add-on Upsell Card */}
              {result.requires_addon ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FFD6C2] bg-white p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
                      <Lock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13.5px] font-black text-[#111111]">
                        Add-on Chads AI Pro · +$149 MXN/mes
                      </p>
                      <p className="text-[12px] text-[#334155]">
                        Desbloquea 500 consultas extra/mes (redacción comercial, análisis y Concierge 24/7).
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/dashboard/plans#ai-pro"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#C2410C]"
                  >
                    Ver Add-on
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : null}

              {/* 1. Confirm Profile Update */}
              {result.plan.intent === "update_profile" &&
              result.plan.proposed_profile_patch &&
              profilePatchEntries.length > 0 ? (
                <div className="rounded-2xl border border-[#FFD6C2] bg-white p-4">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                    Cambios propuestos en tu Perfil Digital
                  </p>
                  <dl className="mt-2 grid gap-1.5 text-[12.5px] sm:grid-cols-2">
                    {profilePatchEntries.map(([key, val]) => (
                      <div key={key} className="rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                        <dt className="font-mono text-[10.5px] text-slate-400">{key}</dt>
                        <dd className="font-bold text-[#111111]">{String(val)}</dd>
                      </div>
                    ))}
                  </dl>
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() =>
                      void executeAction({
                        type: "update_profile",
                        patch: result.plan.proposed_profile_patch,
                      })
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                  >
                    {executing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Confirmar y publicar perfil
                  </button>
                </div>
              ) : null}

              {/* 2. Confirm NFC Tag Update */}
              {result.plan.intent === "update_nfc_tag" &&
              result.plan.proposed_tag_patch ? (
                <div className="rounded-2xl border border-[#FFD6C2] bg-white p-4">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                    Configuración de Tarjeta NFC · {result.plan.proposed_tag_patch.tag_code}
                  </p>
                  <div className="mt-2 space-y-1 text-[12.5px] text-[#334155]">
                    {result.plan.proposed_tag_patch.destination_url ? (
                      <p>
                        Destino:{" "}
                        <strong className="font-mono text-[#111111]">
                          {result.plan.proposed_tag_patch.destination_url}
                        </strong>
                      </p>
                    ) : null}
                    {result.plan.proposed_tag_patch.flow_mode ? (
                      <p>
                        Modo:{" "}
                        <strong className="font-mono text-[#111111]">
                          {result.plan.proposed_tag_patch.flow_mode}
                        </strong>
                      </p>
                    ) : null}
                    {typeof result.plan.proposed_tag_patch.is_active === "boolean" ? (
                      <p>
                        Estado:{" "}
                        <strong className="text-[#111111]">
                          {result.plan.proposed_tag_patch.is_active
                            ? "Activa"
                            : "Pausada"}
                        </strong>
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() =>
                      void executeAction({
                        type: "update_nfc_tag",
                        patch: result.plan.proposed_tag_patch,
                      })
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                  >
                    {executing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5" />
                    )}
                    Aplicar a tarjeta NFC
                  </button>
                </div>
              ) : null}

              {/* 3. Confirm Booking Update */}
              {result.plan.intent === "update_booking" &&
              result.plan.proposed_booking_patch ? (
                <div className="rounded-2xl border border-[#FFD6C2] bg-white p-4">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                    Configuración de Agenda de Reuniones
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 font-mono text-[12px] text-[#111111]">
                    {typeof result.plan.proposed_booking_patch.booking_enabled === "boolean" ? (
                      <span className="rounded-lg bg-[#F8FAFC] px-2.5 py-1">
                        {result.plan.proposed_booking_patch.booking_enabled
                          ? "Agenda: Activa"
                          : "Agenda: Inactiva"}
                      </span>
                    ) : null}
                    {result.plan.proposed_booking_patch.duration_min ? (
                      <span className="rounded-lg bg-[#F8FAFC] px-2.5 py-1">
                        {result.plan.proposed_booking_patch.duration_min} min
                      </span>
                    ) : null}
                    {result.plan.proposed_booking_patch.start_hour &&
                    result.plan.proposed_booking_patch.end_hour ? (
                      <span className="rounded-lg bg-[#F8FAFC] px-2.5 py-1">
                        {result.plan.proposed_booking_patch.start_hour}:00 –{" "}
                        {result.plan.proposed_booking_patch.end_hour}:00
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() =>
                      void executeAction({
                        type: "update_booking",
                        patch: result.plan.proposed_booking_patch,
                      })
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                  >
                    {executing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Calendar className="h-3.5 w-3.5" />
                    )}
                    Guardar configuración de agenda
                  </button>
                </div>
              ) : null}

              {/* 4. Confirm Create Lead */}
              {result.plan.intent === "create_lead" &&
              result.plan.proposed_lead ? (
                <div className="rounded-2xl border border-[#FFD6C2] bg-white p-4">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                    Nuevo contacto para tu CRM
                  </p>
                  <p className="mt-1 text-[14px] font-bold text-[#111111]">
                    {result.plan.proposed_lead.full_name}
                  </p>
                  <p className="text-[12.5px] text-[#334155]">
                    {[
                      result.plan.proposed_lead.company,
                      result.plan.proposed_lead.phone,
                      result.plan.proposed_lead.email,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {result.plan.proposed_lead.notes ? (
                    <p className="mt-1 text-[12px] text-slate-500">
                      {result.plan.proposed_lead.notes}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() =>
                      void executeAction({
                        type: "create_lead",
                        lead: result.plan.proposed_lead,
                      })
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                  >
                    {executing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    Guardar contacto en 1 clic
                  </button>
                </div>
              ) : null}

              {/* 5. Confirm Lead Stage Change */}
              {result.plan.intent === "update_lead_stage" &&
              result.plan.proposed_lead_stage ? (
                <div className="rounded-2xl border border-[#FFD6C2] bg-white p-4">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                    Mover etapa en CRM
                  </p>
                  <p className="mt-1 text-[13.5px] font-bold text-[#111111]">
                    {result.plan.proposed_lead_stage.lead_name} →{" "}
                    <span className="font-mono text-[#FF5500]">
                      {result.plan.proposed_lead_stage.stage}
                    </span>
                  </p>
                  <button
                    type="button"
                    disabled={executing}
                    onClick={() =>
                      void executeAction({
                        type: "update_lead_stage",
                        lead_id: result.plan.proposed_lead_stage!.lead_id,
                        stage: result.plan.proposed_lead_stage!.stage,
                      })
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[12.5px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Confirmar movimiento
                  </button>
                </div>
              ) : null}

              {/* Matched Leads List */}
              {result.matched_leads.length > 0 ? (
                <div className="space-y-1.5">
                  {result.matched_leads.map((lead) => (
                    <Link
                      key={lead.id}
                      href="/dashboard/crm"
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition-colors hover:border-[#FF5500]/50"
                    >
                      <div>
                        <p className="text-[13px] font-bold text-[#111111]">
                          {lead.full_name}
                        </p>
                        <p className="text-[11.5px] text-slate-500">
                          {[lead.company, lead.phone].filter(Boolean).join(" · ") ||
                            "Ver ficha en CRM"}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase text-[#334155]">
                        {lead.stage}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : null}

              {/* WhatsApp Draft */}
              {result.plan.whatsapp_draft ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Borrador para {result.plan.whatsapp_draft.recipient_name}
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13px] text-[#111111]">
                    {result.plan.whatsapp_draft.message}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyDraft(result.plan.whatsapp_draft!.message)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[12px] font-bold text-[#111111] hover:bg-slate-50"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? "Copiado" : "Copiar"}
                    </button>
                    {result.whatsapp_url ? (
                      <a
                        href={result.whatsapp_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3 py-1.5 text-[12px] font-bold text-white hover:bg-[#334155]"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-[#FF5500]" />
                        Abrir en WhatsApp
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {result.plan.target_route ? (
                <Link
                  href={result.plan.target_route}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#334155]"
                >
                  Abrir pantalla
                  <ArrowRight className="h-3.5 w-3.5 text-[#FF5500]" />
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Live Account State Strip */}
        <section className="grid gap-3.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Tu Tarjeta Digital
              </span>
              <Link
                href="/dashboard/profile"
                className="text-[11.5px] font-bold text-[#FF5500] hover:underline"
              >
                Editar →
              </Link>
            </div>
            {snapshot.profile ? (
              <div className="mt-2 space-y-1">
                <p className="truncate text-[14px] font-black text-[#111111]">
                  {snapshot.profile.displayName}
                </p>
                <a
                  href={`https://${idDomain}/u/${snapshot.profile.handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11.5px] text-[#334155] hover:text-[#FF5500]"
                >
                  {idDomain}/u/{snapshot.profile.handle}
                  <ExternalLink className="h-3 w-3" />
                </a>
                <p className="text-[11px] text-slate-500">
                  Tema: <strong>{snapshot.profile.themeStyle}</strong> · Agenda:{" "}
                  <strong>{snapshot.profile.bookingEnabled ? "Activa" : "Inactiva"}</strong>
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-slate-500">
                Aún sin perfil configurado.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Tarjetas NFC ({snapshot.tags.length})
              </span>
              <Link
                href="/dashboard/my-card"
                className="text-[11.5px] font-bold text-[#FF5500] hover:underline"
              >
                Gestionar →
              </Link>
            </div>
            {snapshot.tags.length > 0 ? (
              <div className="mt-2 space-y-1.5">
                {snapshot.tags.slice(0, 2).map((t) => (
                  <div
                    key={t.tagCode}
                    className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-1.5"
                  >
                    <span className="font-mono text-[12px] font-bold text-[#111111]">
                      {t.tagCode}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        t.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {t.isActive ? "Activa" : "Pausada"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[12.5px] text-slate-500">
                Sin tarjetas NFC vinculadas todavía.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Mini CRM
              </span>
              <Link
                href="/dashboard/crm"
                className="text-[11.5px] font-bold text-[#FF5500] hover:underline"
              >
                Abrir CRM →
              </Link>
            </div>
            <p className="mt-2 font-mono text-2xl font-black text-[#111111]">
              {snapshot.leadsCount}
            </p>
            <p className="text-[12px] text-[#334155]">
              contactos totales ·{" "}
              <strong className="text-[#FF5500]">{snapshot.newLeadsCount}</strong>{" "}
              nuevos por atender
            </p>
          </div>
        </section>
      </div>
    </PolarisShell>
  );
}
