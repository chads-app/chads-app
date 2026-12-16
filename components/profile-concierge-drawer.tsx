"use client";

import { useState, type FormEvent } from "react";
import {
  Calendar,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";

interface ConciergeMessage {
  role: "user" | "assistant";
  text: string;
  suggestedAction?: "lead" | "booking" | "whatsapp" | "none";
}

interface ProfileConciergeDrawerProps {
  open: boolean;
  onClose: () => void;
  handle: string;
  hostName: string;
  accentColor: string;
  canCaptureLead: boolean;
  bookingEnabled: boolean;
  whatsappHref: string | null;
  onOpenLead: () => void;
  onOpenBooking: () => void;
}

const QUICK_CHIPS = [
  "¿Qué servicios o productos ofrecen?",
  "Quiero cotizar o recibir información",
  "¿Cómo puedo agendar una reunión?",
];

export function ProfileConciergeDrawer({
  open,
  onClose,
  handle,
  hostName,
  accentColor,
  canCaptureLead,
  bookingEnabled,
  whatsappHref,
  onOpenLead,
  onOpenBooking,
}: ProfileConciergeDrawerProps) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number>(5);
  const [messages, setMessages] = useState<ConciergeMessage[]>([
    {
      role: "assistant",
      text: `Hola, soy el asistente de ${hostName}. ¿Qué te gustaría saber?`,
    },
  ]);

  if (!open) return null;

  async function ask(raw: string) {
    const clean = raw.trim().slice(0, 280);
    if (clean.length < 2 || loading) return;
    setError(null);
    setLoading(true);
    setQuestion("");
    setMessages((prev) => [...prev, { role: "user", text: clean }]);

    try {
      const res = await fetch(
        `/api/profiles/${encodeURIComponent(handle)}/concierge`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: clean }),
        }
      );
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reply?: string;
        suggested_action?: "lead" | "booking" | "whatsapp" | "none";
        remaining_messages?: number;
        error?: string;
      };

      if (!res.ok || !payload.reply) {
        setError(
          payload.error ?? "No pudimos responder en este momento."
        );
        return;
      }

      if (typeof payload.remaining_messages === "number") {
        setRemaining(payload.remaining_messages);
      }
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: payload.reply!,
          suggestedAction: payload.suggested_action,
        },
      ]);
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111111]/55 p-3 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-[#111111] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#F8FAFC] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: accentColor }}
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[13.5px] font-black text-[#111111]">
                Asistente de {hostName}
              </h2>
              <p className="font-mono text-[10.5px] text-slate-500">
                Respuestas rápidas · {remaining} restantes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                m.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#111111] text-white"
                    : "border border-slate-200 bg-[#F8FAFC] text-[#111111]"
                }`}
              >
                {m.text}
              </div>

              {m.role === "assistant" &&
              m.suggestedAction &&
              m.suggestedAction !== "none" ? (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {m.suggestedAction === "booking" && bookingEnabled ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBooking();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5500] px-3 py-1 text-[11.5px] font-bold text-white"
                    >
                      <Calendar className="h-3 w-3" />
                      Agendar reunión
                    </button>
                  ) : null}
                  {m.suggestedAction === "lead" && canCaptureLead ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenLead();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3 py-1 text-[11.5px] font-bold text-white"
                    >
                      <UserPlus className="h-3 w-3 text-[#FF5500]" />
                      Dejar mis datos
                    </button>
                  ) : null}
                  {m.suggestedAction === "whatsapp" && whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3 py-1 text-[11.5px] font-bold text-white"
                    >
                      <MessageCircle className="h-3 w-3 text-[#FF5500]" />
                      Escribir por WhatsApp
                    </a>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}

          {loading ? (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-[12px] text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5500]" />
              Consultando…
            </div>
          ) : null}

          {messages.length === 1 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void ask(chip)}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-[#334155] transition-colors hover:border-[#FF5500]/50 hover:bg-[#FFF5F0] hover:text-[#111111]"
                >
                  {chip}
                </button>
              ))}
            </div>
          ) : null}

          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-700">
              {error}
            </p>
          ) : null}
        </div>

        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-100 bg-white p-3"
        >
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 focus-within:border-[#FF5500] focus-within:bg-white">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={280}
              disabled={loading || remaining <= 0}
              placeholder={
                remaining <= 0
                  ? "Límite alcanzado · deja tus datos arriba"
                  : "Escribe tu pregunta…"
              }
              className="w-full bg-transparent text-[14px] text-[#111111] placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || remaining <= 0 || question.trim().length < 2}
              aria-label="Enviar pregunta"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40"
              style={{ backgroundColor: accentColor }}
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
