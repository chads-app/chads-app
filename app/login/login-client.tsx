"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { SocialAuthButtons } from "@/components/social-auth-buttons";
import { ChadsLogo } from "@/components/chads-logo";

export function LoginClient({
  nextPath,
  initialError,
  isDemoHost = false,
  isAdminHost = false,
}: {
  nextPath: string;
  initialError: string | null;
  isDemoHost?: boolean;
  isAdminHost?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const requiresChadsDomain = isAdminHost || isDemoHost;

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (requiresChadsDomain && !/^[^@\s]+@chads\.mx$/i.test(normalizedEmail)) {
      setError(
        isDemoHost
          ? "Acceso exclusivo para fuerza de ventas. Usa tu correo corporativo @chads.mx."
          : "Acceso exclusivo para equipo interno. Usa tu correo corporativo @chads.mx."
      );
      return;
    }

    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (signInError) {
        setError("Correo o contraseña incorrectos.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("No se pudo iniciar sesión. Verifica tu conexión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-5 py-10">
        <header className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-600 shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-[#FF5500]" />
            {isAdminHost ? "Back Office" : "Acceso seguro"}
          </span>
        </header>

        <section className="relative my-10 overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />

          {isAdminHost ? (
            <div className="mb-5 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs text-[#111111]">
              <p className="font-black text-[#111111]">
                Back Office · admin.chads.mx
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-500">
                Acceso interno para pedidos, grabado NFC y guías Envia.com.
              </p>
            </div>
          ) : null}

          {isDemoHost ? (
            <div className="mb-5 rounded-2xl border border-[#FFD6C2] bg-[#FFF5F0] px-4 py-3 text-xs text-[#111111]">
              <p className="font-black text-[#FF5500]">
                Entorno Demo · demo.chads.mx
              </p>
              <p className="mt-0.5 text-[11.5px] text-slate-600">
                Acceso exclusivo para vendedores <strong>@chads.mx</strong>. Tu
                número de vendedor (Sales ID) se asigna automáticamente.
              </p>
            </div>
          ) : null}

          <div className="mb-6 space-y-1.5">
            <h1 className="text-[24px] font-black tracking-[-0.03em] text-[#111111]">
              Inicia sesión en Chads
            </h1>
            <p className="text-[13.5px] leading-relaxed text-slate-500">
              {requiresChadsDomain
                ? "Entra con tu correo corporativo @chads.mx."
                : "Gestiona tu perfil digital, tarjetas NFC y contactos desde un solo lugar."}
            </p>
          </div>

          {!requiresChadsDomain ? (
            <>
              <SocialAuthButtons
                mode="login"
                nextPath={nextPath}
                onError={setError}
              />

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-3 text-[11.5px] font-bold text-slate-400">
                    o entra con tu correo
                  </span>
                </div>
              </div>
            </>
          ) : null}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-[12px] font-bold text-[#111111]"
              >
                {requiresChadsDomain
                  ? "Correo corporativo (@chads.mx)"
                  : "Correo electrónico"}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                placeholder={
                  requiresChadsDomain ? "nombre@chads.mx" : "tu@correo.mx"
                }
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-[12px] font-bold text-[#111111]"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                />
              </div>
            </div>

            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] font-bold text-red-700">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] px-4 py-3 text-[14px] font-bold text-white shadow-[0_12px_28px_-8px_rgba(255,85,0,0.6)] transition-all hover:bg-[#C2410C] disabled:opacity-60"
            >
              {loading
                ? "Verificando acceso..."
                : isAdminHost
                  ? "Entrar al Back Office"
                  : "Entrar a mi espacio"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {isAdminHost ? (
            <p className="mt-5 text-center text-[11.5px] text-slate-500">
              Acceso exclusivamente por invitación de un Super Admin{" "}
              <code className="font-mono font-bold text-[#111111]">
                @chads.mx
              </code>
              .
            </p>
          ) : (
            <p className="mt-5 text-center text-[13px] text-slate-500">
              ¿Aún no tienes cuenta?{" "}
              <Link
                href="/register?plan=free"
                className="font-bold text-[#FF5500] hover:underline"
              >
                Crear cuenta gratis
              </Link>
            </p>
          )}
        </section>

        <footer className="flex items-center justify-between text-[12px] text-slate-500">
          <span className="font-bold text-slate-600">
            Chads: simple, sencillo, sin complicaciones.
          </span>
          <Link href="/" className="font-bold text-[#111111] hover:text-[#FF5500]">
            chads.mx
          </Link>
        </footer>
      </main>
    </div>
  );
}
