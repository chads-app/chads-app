"use client";

import { useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Globe,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Type,
} from "lucide-react";

export interface ProfileAutofillDraft {
  display_name: string | null;
  job_title: string | null;
  company_name: string | null;
  bio: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website_url: string | null;
  website_label: string | null;
  social_links: Array<{ label: string; url: string }>;
  ai_context: string | null;
  booking_title: string | null;
}

export function AiProfileAutofillCard({
  orgId,
  onApply,
}: {
  orgId: string;
  onApply: (draft: ProfileAutofillDraft) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<"web" | "text" | "card">("web");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      setError("La imagen debe pesar menos de 1.8 MB.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCardImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleGenerate() {
    setError(null);
    setDoneMessage(null);
    setLoading(true);

    try {
      const res = await fetch("/api/ai/profile-autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: orgId,
          website_url: mode === "web" ? websiteUrl.trim() : undefined,
          source_text: mode === "text" ? sourceText.trim() : undefined,
          card_image_base64: mode === "card" ? cardImage ?? undefined : undefined,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        draft?: ProfileAutofillDraft;
        error?: string;
        quota?: { remaining: number; limit: number };
      };

      if (!res.ok || !payload.draft) {
        setError(payload.error ?? "No se pudo autocompletar el perfil.");
        return;
      }

      onApply(payload.draft);
      setDoneMessage(
        `Perfil llenado con IA. Revisa los cambios y haz clic en Guardar.${
          payload.quota
            ? ` (${payload.quota.remaining}/${payload.quota.limit} acciones IA restantes)`
            : ""
        }`
      );
    } catch {
      setError("Error de conexión al llamar a Gemini.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#FFD6C2] bg-gradient-to-br from-[#FFF5F0] via-white to-white shadow-xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[13.5px] font-black text-[#111111]">
              Autocompletar tu perfil en 10 segundos con IA
            </p>
            <p className="text-[12px] text-[#334155]">
              Pega tu web, escribe 2 líneas o sube foto de tu tarjeta actual.
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#FF5500]" />
        )}
      </button>

      {expanded ? (
        <div className="space-y-3 border-t border-[#FFD6C2]/60 px-4 pb-4 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "web", label: "Sitio web", Icon: Globe },
                { id: "text", label: "Descripción breve", Icon: Type },
                { id: "card", label: "Foto de tarjeta", Icon: ImageIcon },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold transition-colors ${
                  mode === id
                    ? "bg-[#111111] text-white"
                    : "border border-slate-200 bg-white text-[#334155] hover:border-slate-300"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {mode === "web" ? (
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://tuempresa.mx"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[13.5px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
            />
          ) : null}

          {mode === "text" ? (
            <textarea
              rows={3}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              maxLength={1500}
              placeholder="Ej. Soy Erik, fundador de The Ecommerce Game en CDMX. Ayudamos a marcas en Shopify y Tiendanube a escalar ventas…"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[13.5px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
            />
          ) : null}

          {mode === "card" ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4 text-center hover:border-[#FF5500]">
              <ImageIcon className="h-5 w-5 text-[#FF5500]" />
              <span className="mt-1 text-[12.5px] font-bold text-[#111111]">
                {cardImage
                  ? "Foto lista · clic para cambiar"
                  : "Sube foto de tu tarjeta actual (JPG/PNG)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          ) : null}

          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-700">
              {error}
            </p>
          ) : null}

          {doneMessage ? (
            <p className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{doneMessage}</span>
            </p>
          ) : null}

          <button
            type="button"
            disabled={
              loading ||
              (mode === "web" && !websiteUrl.trim()) ||
              (mode === "text" && !sourceText.trim()) ||
              (mode === "card" && !cardImage)
            }
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-4 py-2.5 text-[13px] font-bold text-white transition-colors hover:bg-[#C2410C] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {loading ? "Analizando con Gemini…" : "Llenar perfil con IA"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
