"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  Lock,
  MessageCircle,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";

interface CommandLead {
  id: string;
  full_name: string;
  company: string | null;
  phone: string | null;
  stage: string;
}

interface QuotaState {
  config: { used: number; limit: number; remaining: number };
  pro: { used: number; limit: number; remaining: number };
  proAddonActive?: boolean;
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
  proposed_profile_patch: Record<string, unknown> | null;
  proposed_tag_patch: {
    tag_code: string;
    destination_url: string | null;
    flow_mode: string | null;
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

const SUGGESTIONS = [
  "Cambia el tema de mi tarjeta a oscuro",
  "Activa mi agenda de 10:00 a 18:00",
  "¿Qué leads nuevos tengo sin contactar?",
  "Crea un lead de Carlos Ruiz de Café Nómada, tel 5512345678",
];

export function AgenticCommandBar({
  orgId,
  variant = "pill",
}: {
  orgId: string;
  variant?: "pill" | "fab";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [quota, setQuota] = useState<QuotaState | null>(null);
  const [result, setResult] = useState<{
    plan: CommandPlan;
    matched_leads: CommandLead[];
    whatsapp_url: string | null;
    requires_addon: boolean;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => inputRef.current?.focus(), 40);
    if (!quota && orgId) {
      fetch(`/api/ai/quota?org_id=${encodeURIComponent(orgId)}`)
        .then((r) => r.json())
        .then((d: { ok?: boolean; quota?: QuotaState }) => {
          if (d.ok && d.quota?.config) setQuota(d.quota);
        })
        .catch(() => {});
    }
  }, [open, orgId, quota]);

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
        body: JSON.stringify({ org_id: orgId, prompt: clean }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        plan?: CommandPlan;
        matched_leads?: CommandLead[];
        whatsapp_url?: string | null;
        requires_addon?: boolean;
        quota?: QuotaState;
      };

      if (payload.quota?.config) setQuota(payload.quota);
      if (!res.ok || !payload.plan) {
        setError(payload.error ?? "No pudimos procesar tu solicitud.");
        return;
      }

      setResult({
        plan: payload.plan,
        matched_leads: payload.matched_leads ?? [],
        whatsapp_url: payload.whatsapp_url ?? null,
        requires_addon: Boolean(payload.requires_addon),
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
        body: JSON.stringify({ org_id: orgId, execute }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "No se pudo ejecutar la acción.");
        return;
      }
      setSuccessMsg(payload.message ?? "Configuración aplicada.");
      router.refresh();
    } catch {
      setError("Error de red al ejecutar la acción.");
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
    <>
      {variant === "fab" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Agente Chads (⌘K)"
          aria-label="Abrir Agente Chads (⌘K)"
          className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#FF5500] text-white shadow-[0_12px_28px_-6px_rgba(255,85,0,0.65)] transition-all hover:scale-105 hover:bg-[#C2410C]"
        >
          <Sparkles className="h-5 w-5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-bold text-[#334155] transition-all hover:border-[#FF5500]/50 hover:bg-white hover:text-[#111111]"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#FF5500]" />
          <span className="hidden sm:inline">Configurar con IA…</span>
          <span className="sm:hidden">IA</span>
          <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 md:inline">
            ⌘K
          </kbd>
        </button>
      )}

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#111111]/50 px-4 pt-16 backdrop-blur-xs sm:pt-24"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#111111] text-[#FF5500]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12.5px] font-black text-[#111111]">
                  Agente Chads
                </span>
                <span className="hidden rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-slate-200 sm:inline">
                  Configuración incluida
                </span>
              </div>

              <div className="flex items-center gap-3">
                {quota ? (
                  <span className="font-mono text-[10.5px] font-semibold text-slate-500">
                    Config {quota.config.used}/{quota.config.limit}
                  </span>
                ) : null}
                <Link
                  href="/dashboard/assistant"
                  onClick={() => setOpen(false)}
                  className="text-[11px] font-bold text-[#FF5500] hover:underline"
                >
                  Vista completa →
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-[#111111]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-4">
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 focus-within:border-[#FF5500]">
                <input
                  ref={inputRef}
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  maxLength={400}
                  placeholder="Configura tu perfil, tarjeta NFC, agenda o CRM…"
                  className="w-full bg-transparent text-[14px] text-[#111111] placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || prompt.trim().length < 2}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[12.5px] font-bold text-white transition-colors hover:bg-[#C2410C] disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5" />
                  )}
                  Ejecutar
                </button>
              </div>

              {!result && !loading ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setPrompt(item);
                        void runPrompt(item);
                      }}
                      className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-left text-[11.5px] font-medium text-[#334155] transition-colors hover:border-[#FF5500]/40 hover:bg-[#FFF5F0] hover:text-[#111111]"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              ) : null}
            </form>

            {error ? (
              <div className="mx-4 mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] font-medium text-red-700">
                {error}
              </div>
            ) : null}

            {successMsg ? (
              <div className="mx-4 mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12.5px] font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            ) : null}

            {result ? (
              <div className="mx-4 mb-4 space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
                <p className="text-[13.5px] leading-relaxed text-[#111111]">
                  {result.plan.reply}
                </p>

                {result.requires_addon ? (
                  <Link
                    href="/dashboard/plans#ai-pro"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-[#FFD6C2] bg-white px-3.5 py-2.5 text-[12.5px] font-bold text-[#111111] hover:border-[#FF5500]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-[#FF5500]" />
                      Activar Chads AI Pro (+$149 MXN/mes)
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#FF5500]" />
                  </Link>
                ) : null}

                {result.plan.intent === "update_profile" &&
                result.plan.proposed_profile_patch &&
                profilePatchEntries.length > 0 ? (
                  <div className="rounded-xl border border-[#FFD6C2] bg-white p-3.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                      Confirmar cambio en Perfil Digital
                    </p>
                    <div className="mt-1.5 space-y-1 text-[12px] text-[#334155]">
                      {profilePatchEntries.map(([k, v]) => (
                        <p key={k}>
                          <span className="font-mono text-slate-400">{k}:</span>{" "}
                          <strong className="text-[#111111]">{String(v)}</strong>
                        </p>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={executing}
                      onClick={() =>
                        void executeAction({
                          type: "update_profile",
                          patch: result.plan.proposed_profile_patch,
                        })
                      }
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Aplicar al perfil
                    </button>
                  </div>
                ) : null}

                {result.plan.intent === "update_nfc_tag" &&
                result.plan.proposed_tag_patch ? (
                  <div className="rounded-xl border border-[#FFD6C2] bg-white p-3.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                      Tarjeta NFC {result.plan.proposed_tag_patch.tag_code}
                    </p>
                    <button
                      type="button"
                      disabled={executing}
                      onClick={() =>
                        void executeAction({
                          type: "update_nfc_tag",
                          patch: result.plan.proposed_tag_patch,
                        })
                      }
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Aplicar a tarjeta NFC
                    </button>
                  </div>
                ) : null}

                {result.plan.intent === "update_booking" &&
                result.plan.proposed_booking_patch ? (
                  <div className="rounded-xl border border-[#FFD6C2] bg-white p-3.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                      Configurar Agenda
                    </p>
                    <button
                      type="button"
                      disabled={executing}
                      onClick={() =>
                        void executeAction({
                          type: "update_booking",
                          patch: result.plan.proposed_booking_patch,
                        })
                      }
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Guardar agenda
                    </button>
                  </div>
                ) : null}

                {result.plan.intent === "create_lead" &&
                result.plan.proposed_lead ? (
                  <div className="rounded-xl border border-[#FFD6C2] bg-white p-3.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#C2410C]">
                      Confirmar alta de contacto
                    </p>
                    <p className="mt-1 text-[13px] font-bold text-[#111111]">
                      {result.plan.proposed_lead.full_name}
                    </p>
                    <button
                      type="button"
                      disabled={executing}
                      onClick={() =>
                        void executeAction({
                          type: "create_lead",
                          lead: result.plan.proposed_lead,
                        })
                      }
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Guardar contacto
                    </button>
                  </div>
                ) : null}

                {result.plan.intent === "update_lead_stage" &&
                result.plan.proposed_lead_stage ? (
                  <div className="rounded-xl border border-[#FFD6C2] bg-white p-3.5">
                    <p className="text-[12.5px] font-bold text-[#111111]">
                      Mover {result.plan.proposed_lead_stage.lead_name} →{" "}
                      {result.plan.proposed_lead_stage.stage}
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
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Confirmar cambio
                    </button>
                  </div>
                ) : null}

                {result.matched_leads.length > 0 ? (
                  <div className="space-y-1.5">
                    {result.matched_leads.map((lead) => (
                      <button
                        key={lead.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          router.push("/dashboard/crm");
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-[#FF5500]/50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[#111111]">
                            {lead.full_name}
                          </p>
                          <p className="truncate text-[11.5px] text-slate-500">
                            {[lead.company, lead.phone].filter(Boolean).join(" · ") ||
                              "Ver ficha"}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#334155]">
                          {lead.stage}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}

                {result.plan.whatsapp_draft ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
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
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-bold text-[#111111] hover:bg-slate-50"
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
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push(result.plan.target_route!);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#334155]"
                  >
                    Ir ahora
                    <ArrowRight className="h-3.5 w-3.5 text-[#FF5500]" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
