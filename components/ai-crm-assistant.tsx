"use client";

import { useState, type ChangeEvent } from "react";
import {
  Check,
  Copy,
  Image as ImageIcon,
  Loader2,
  Mail,
  MessageCircle,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";

export function AiCrmQuickCaptureModal({
  open,
  onClose,
  orgId,
  onLeadCreated,
}: {
  open: boolean;
  onClose: () => void;
  orgId: string;
  onLeadCreated: () => void;
}) {
  const [rawText, setRawText] = useState("");
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      setError("La imagen debe pesar menos de 1.8 MB.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCardImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleExtractAndSave() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/ai/crm-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: orgId,
          raw_text: rawText.trim() || undefined,
          card_image_base64: cardImage ?? undefined,
          save_immediately: true,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "No se pudo extraer el contacto.");
        return;
      }
      setRawText("");
      setCardImage(null);
      onLeadCreated();
      onClose();
    } catch {
      setError("Error de red al procesar el lead con Gemini.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-[14px] font-black text-[#111111]">
                Captura rápida con IA
              </h3>
              <p className="text-[11.5px] text-slate-500">
                Pega un mensaje o sube foto de tarjeta y lo guardamos listo en tu CRM.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            maxLength={1500}
            placeholder="Ej. Conocí a Laura Méndez de Grupo Kora en la expo, cel 55 4321 9876, laura@kora.mx. Quiere cotizar 25 tarjetas para su equipo de ventas."
            className="w-full rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-[13.5px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
          />

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-3 py-2.5 text-[12.5px] font-bold text-[#334155] hover:border-[#FF5500] hover:text-[#111111]">
            <ImageIcon className="h-4 w-4 text-[#FF5500]" />
            <span>
              {cardImage
                ? "Foto de tarjeta adjunta · cambiar"
                : "Opcional: adjuntar foto de tarjeta de papel"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFile}
              className="hidden"
            />
          </label>

          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            disabled={loading || (!rawText.trim() && !cardImage)}
            onClick={() => void handleExtractAndSave()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#C2410C] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {loading ? "Extrayendo y guardando…" : "Extraer y guardar lead"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AiLeadFollowupBox({
  orgId,
  leadId,
}: {
  orgId: string;
  leadId: string;
}) {
  const [tone, setTone] = useState<"cercano" | "ejecutivo">("cercano");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<{
    channel: "whatsapp" | "email";
    subject: string | null;
    message: string;
    next_step_tip: string;
    whatsapp_url: string | null;
    mailto_url: string | null;
  } | null>(null);

  async function generate(channel: "whatsapp" | "email") {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/ai/crm-followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: orgId,
          lead_id: leadId,
          channel,
          tone,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        channel?: "whatsapp" | "email";
        draft?: {
          subject: string | null;
          message: string;
          next_step_tip: string;
        };
        whatsapp_url?: string | null;
        mailto_url?: string | null;
        error?: string;
      };
      if (!res.ok || !payload.draft) {
        setError(payload.error ?? "No se pudo redactar el seguimiento.");
        return;
      }
      setResult({
        channel: payload.channel ?? channel,
        subject: payload.draft.subject,
        message: payload.draft.message,
        next_step_tip: payload.draft.next_step_tip,
        whatsapp_url: payload.whatsapp_url ?? null,
        mailto_url: payload.mailto_url ?? null,
      });
    } catch {
      setError("Error de red al redactar el mensaje.");
    } finally {
      setLoading(false);
    }
  }

  async function copyMessage() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="rounded-2xl border border-[#FFD6C2] bg-[#FFF5F0]/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#FF5500]" />
          <span className="text-[12px] font-black text-[#111111]">
            Seguimiento IA en 1 clic
          </span>
        </div>

        <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 text-[10.5px] font-bold">
          {(["cercano", "ejecutivo"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTone(t)}
              className={`rounded-full px-2 py-0.5 capitalize transition-colors ${
                tone === t
                  ? "bg-[#111111] text-white"
                  : "text-slate-500 hover:text-[#111111]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={loading}
          onClick={() => void generate("whatsapp")}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-3 py-1.5 text-[11.5px] font-bold text-white hover:bg-[#334155] disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <MessageCircle className="h-3.5 w-3.5 text-[#FF5500]" />
          )}
          Preparar WhatsApp
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => void generate("email")}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#111111] hover:border-[#FF5500]/50 disabled:opacity-50"
        >
          <Mail className="h-3.5 w-3.5 text-[#FF5500]" />
          Preparar correo
        </button>
      </div>

      {error ? (
        <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11.5px] font-semibold text-red-700">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          {result.subject ? (
            <p className="text-[11.5px] font-bold text-[#334155]">
              Asunto: <span className="text-[#111111]">{result.subject}</span>
            </p>
          ) : null}
          <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-[#111111]">
            {result.message}
          </p>
          <p className="text-[11px] font-medium text-slate-500">
            Siguiente paso: {result.next_step_tip}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void copyMessage()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11.5px] font-bold text-[#111111] hover:bg-slate-50"
            >
              {copied ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copied ? "Copiado" : "Copiar"}
            </button>
            {result.whatsapp_url ? (
              <a
                href={result.whatsapp_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-[#FF5500] px-2.5 py-1 text-[11.5px] font-bold text-white hover:bg-[#C2410C]"
              >
                <MessageCircle className="h-3 w-3" />
                Abrir WhatsApp
              </a>
            ) : null}
            {result.channel === "email" && result.mailto_url ? (
              <a
                href={result.mailto_url}
                className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-2.5 py-1 text-[11.5px] font-bold text-white"
              >
                <Mail className="h-3 w-3 text-[#FF5500]" />
                Abrir correo
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
