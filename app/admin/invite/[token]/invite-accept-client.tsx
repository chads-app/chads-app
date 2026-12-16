"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";
import type { InternalAdminRole } from "@/lib/types/database";

interface InviteAcceptClientProps {
  token: string;
  email: string;
  role: InternalAdminRole;
  invitedBy: string;
}

export function InviteAcceptClient({
  token,
  email,
  role,
  invitedBy,
}: InviteAcceptClientProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleAccept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          fullName: fullName.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "No se pudo activar tu cuenta.");
        return;
      }

      setDone(true);
      window.setTimeout(() => {
        router.push("/login?next=/admin/orders");
      }, 1500);
    } catch {
      setError("Error de red al completar tu registro.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-blueprint-grid flex min-h-screen flex-col items-center justify-center px-4 py-10 font-lato text-[#111111]">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
        />

        <div className="flex items-center justify-between">
          <ChadsLogo variant="lockup" size="sm" />
          <span className="inline-flex items-center gap-1 rounded-full bg-[#111111] px-2.5 py-1 text-[11px] font-bold text-white">
            <ShieldCheck className="h-3 w-3 text-[#FF5500]" />
            Equipo Interno
          </span>
        </div>

        {done ? (
          <div className="space-y-3 py-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="text-[20px] font-black text-[#111111]">
              ¡Cuenta interna activada!
            </h1>
            <p className="text-[13px] text-slate-500">
              Redirigiendo a <code className="font-mono font-bold text-[#111111]">admin.chads.mx</code>{" "}
              para iniciar sesión...
            </p>
          </div>
        ) : (
          <>
            <div className="mt-6">
              <h1 className="text-[22px] font-black tracking-[-0.025em] text-[#111111]">
                Activa tu acceso a admin.chads.mx
              </h1>
              <p className="mt-1 text-[13px] text-slate-500">
                Invitado por{" "}
                <strong className="font-mono text-[#111111]">{invitedBy}</strong>{" "}
                con rol{" "}
                <strong className="text-[#FF5500]">
                  {role === "super_admin" ? "Super Admin" : "Operador"}
                </strong>
                .
              </p>
            </div>

            <form onSubmit={handleAccept} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                  Correo corporativo autorizado
                </label>
                <input
                  type="email"
                  readOnly
                  value={email}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[13px] font-bold text-slate-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                  Tu nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Erik Rowe"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-[14px] text-[#111111] focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                  Crear contraseña (mín. 8 caracteres) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-[14px] text-[#111111] focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                  Confirmar contraseña *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-[14px] text-[#111111] focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              {error ? (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[12.5px] font-bold text-red-700">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-4 py-3 text-[14px] font-bold text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.6)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {submitting ? "Activando cuenta..." : "Activar acceso interno"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
