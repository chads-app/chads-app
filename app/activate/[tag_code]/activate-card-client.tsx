"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Loader2, Nfc, ShieldCheck } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";

interface ActivateCardClientProps {
  tagCode: string;
  deviceLabel: string;
  finishLabel: string;
  planTier: string;
  userEmail: string | null;
}

export function ActivateCardClient({
  tagCode,
  deviceLabel,
  finishLabel,
  planTier,
  userEmail,
}: ActivateCardClientProps) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const nextPath = `/activate/${encodeURIComponent(tagCode)}`;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/nfc/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tag_code: tagCode,
          activation_pin: pin.trim().toUpperCase(),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "No se pudo activar tu tarjeta.");
        return;
      }

      setDone(true);
      window.setTimeout(() => {
        router.push("/dashboard/my-card");
        router.refresh();
      }, 900);
    } catch {
      setError("Error de conexión al activar tu tarjeta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 py-10 font-lato text-[#111111]">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between">
          <ChadsLogo variant="lockup" size="sm" />
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
            <ShieldCheck className="h-3.5 w-3.5" />
            Original Chads
          </span>
        </div>

        {/* Physical Card Visual Pill */}
        <div className="mt-6 rounded-2xl bg-[#111111] p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
              {deviceLabel}
            </span>
            <Nfc className="h-4 w-4 text-[#FF5500]" />
          </div>
          <p className="mt-4 font-mono text-xl font-black tracking-wider text-white">
            {tagCode}
          </p>
          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
            <span>Acabado: {finishLabel}</span>
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-bold uppercase text-white">
              Plan {planTier}
            </span>
          </div>
        </div>

        {done ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <h2 className="mt-2 text-base font-black text-emerald-900">
              ¡Tarjeta Chads activada!
            </h2>
            <p className="mt-1 text-xs text-emerald-800">
              Redirigiendo a tu panel para personalizarla…
            </p>
          </div>
        ) : !userEmail ? (
          <div className="mt-6 space-y-3 text-center">
            <h1 className="text-xl font-black tracking-tight text-[#111111]">
              Activa tu nueva tarjeta Chads
            </h1>
            <p className="text-xs leading-relaxed text-slate-500">
              Inicia sesión o crea tu cuenta gratis para vincular este chip NFC a
              tu perfil digital con el PIN de 6 dígitos de tu empaque.
            </p>
            <div className="grid gap-2 pt-2">
              <Link
                href={`/login?next=${encodeURIComponent(nextPath)}`}
                className="inline-flex w-full items-center justify-center rounded-xl bg-[#FF5500] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] hover:bg-[#C2410C]"
              >
                Iniciar sesión y activar
              </Link>
              <Link
                href={`/register?next=${encodeURIComponent(nextPath)}`}
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#111111] hover:bg-slate-50"
              >
                Crear cuenta nueva
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <h1 className="text-xl font-black tracking-tight text-[#111111]">
                Vincula tu tarjeta
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Sesión activa:{" "}
                <strong className="font-semibold text-[#111111]">
                  {userEmail}
                </strong>
              </p>
            </div>

            <div>
              <label
                htmlFor="activation-pin"
                className="block text-xs font-bold text-[#111111]"
              >
                PIN de activación (6 dígitos en tu empaque)
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="activation-pin"
                  type="text"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.toUpperCase())}
                  placeholder="Ej. K7P9M2"
                  maxLength={10}
                  autoFocus
                  required
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-4 font-mono text-sm font-bold uppercase tracking-[0.2em] text-[#111111] placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-400 focus:border-[#FF5500] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading || pin.trim().length < 4}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {loading ? "Activando…" : "Activar tarjeta Chads"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
