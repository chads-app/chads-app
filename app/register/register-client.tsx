"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Sparkles,
  Store,
} from "lucide-react";
import { SocialAuthButtons } from "@/components/social-auth-buttons";
import { ChadsLogo } from "@/components/chads-logo";
import {
  PLAN_CONFIG,
  PLAN_TIERS,
  type PlanTier,
} from "@/lib/plans/entitlements";

const HIGHLIGHTS = [
  "Chad Free: tu perfil digital en id.chads.mx/u/tu-nombre sin costo",
  "Chad Solo: CRM basado en tus registros + captura con IA sin reimprimir tarjetas jamás",
  "Chad Teams & Enterprise: operación diseñada para equipos, expos, restaurantes y sucursales",
] as const;

export function RegisterClient() {
  const router = useRouter();
  const [planTier, setPlanTier] = useState<PlanTier>("free");
  const [brandName, setBrandName] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeCity, setStoreCity] = useState("CDMX");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refLinkId, setRefLinkId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const plan = (params.get("plan") ?? "").toLowerCase();
    if (
      plan === "free" ||
      plan === "solo" ||
      plan === "teams" ||
      plan === "omni"
    ) {
      setPlanTier(plan);
    }
    const company = params.get("company")?.trim();
    if (company) {
      setBrandName((prev) => prev || company);
    }
    const refLink = params.get("ref_link")?.trim();
    if (refLink) {
      setRefLinkId(refLink);
    }
  }, []);

  const needsStoreFields = planTier === "teams" || planTier === "omni";

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_tier: planTier,
          brand_name: brandName.trim(),
          store_name: needsStoreFields ? storeName.trim() || undefined : undefined,
          store_city: needsStoreFields ? storeCity.trim() || undefined : undefined,
          email: email.trim().toLowerCase(),
          password,
          ref_link_id: refLinkId ?? undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        requires_login?: boolean;
        default_route?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "No se pudo crear tu cuenta.");
        return;
      }

      if (payload.requires_login) {
        router.push("/login");
        return;
      }

      router.push(payload.default_route ?? "/dashboard");
      router.refresh();
    } catch {
      setError("Error de conexión al crear tu cuenta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2">
            <ChadsLogo variant="lockup" size="md" />
          </Link>

          <Link
            href="/login"
            className="text-[13px] font-medium text-slate-600 hover:text-[#111111]"
          >
            ¿Ya tienes cuenta?{" "}
            <span className="font-bold text-[#FF5500]">Inicia sesión</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl items-start gap-10 px-5 py-10 sm:px-8 lg:grid-cols-12 lg:py-14">
        {/* Left Brand Story Column */}
        <section className="space-y-6 lg:col-span-5 lg:pt-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD6C2] bg-[#FFF5F0] px-3 py-1 text-[11.5px] font-bold text-[#FF5500]">
            <Sparkles className="h-3.5 w-3.5" />
            Activación inmediata · Sin tarjeta requerida
          </span>

          <div className="space-y-3">
            <h1 className="text-[32px] font-black leading-[1.08] tracking-[-0.03em] text-[#111111] sm:text-[38px]">
              Crea tu espacio{" "}
              <span className="text-[#FF5500]">Chads</span> en un minuto.
            </h1>
            <p className="text-[15.5px] leading-relaxed text-slate-600">
              Empieza gratis con tu tarjeta digital y escala a hardware NFC,
              CRM y atribución cuando tu negocio lo necesite.
            </p>
          </div>

          <ul className="space-y-3 pt-1">
            {HIGHLIGHTS.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-[13.5px] leading-relaxed text-slate-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5500]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_10px_28px_-14px_rgba(15,23,42,0.08)]">
            <p className="text-[13px] font-black text-[#111111]">
              Chads: simple, sencillo, sin complicaciones.
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
              ¿Prefieres ordenar tarjetas físicas, llaveros o Mini Tótem primero?{" "}
              <Link
                href="/store?plan=solo"
                className="font-bold text-[#FF5500] hover:underline"
              >
                Configurar pedido NFC →
              </Link>
            </p>
          </div>
        </section>

        {/* Right Registration Card */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)] lg:col-span-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />

          <div className="mb-5">
            <h2 className="text-[20px] font-black tracking-[-0.02em] text-[#111111]">
              Crea tu cuenta
            </h2>
            <p className="mt-0.5 text-[13px] text-slate-500">
              Entra con Google/Microsoft o regístrate con tu correo.
            </p>
          </div>

          <SocialAuthButtons
            mode="register"
            nextPath="/dashboard"
            onError={setError}
          />

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-[11.5px] font-bold text-slate-400">
                o regístrate con tu correo
              </span>
            </div>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="mb-2 block text-[12px] font-bold text-[#111111]">
                Plan inicial
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PLAN_TIERS.filter((tier) => tier !== "omni").map((tier) => {
                  const def = PLAN_CONFIG[tier];
                  const selected = planTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPlanTier(tier)}
                      className={
                        selected
                          ? "rounded-xl border-2 border-[#FF5500] bg-[#FFF5F0] px-3.5 py-2.5 text-left transition-all"
                          : "rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
                      }
                    >
                      <p className="text-[13px] font-black text-[#111111]">
                        {def.name}
                      </p>
                      <p className="font-mono text-[11px] font-bold text-slate-500">
                        {def.priceLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-brand"
                className="mb-1.5 block text-[12px] font-bold text-[#111111]"
              >
                {planTier === "free" || planTier === "solo"
                  ? "Tu nombre o marca personal"
                  : "Nombre de tu marca o empresa"}
              </label>
              <div className="relative">
                <Store className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-brand"
                  type="text"
                  required
                  placeholder={
                    planTier === "free" || planTier === "solo"
                      ? "Ej. Sofía Ramírez"
                      : "Ej. Nómada Coffee Roasters"
                  }
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                />
              </div>
            </div>

            {needsStoreFields ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-store"
                    className="mb-1.5 block text-[12px] font-bold text-[#111111]"
                  >
                    Primera sucursal
                  </label>
                  <input
                    id="reg-store"
                    type="text"
                    placeholder="Sucursal Principal"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-city"
                    className="mb-1.5 block text-[12px] font-bold text-[#111111]"
                  >
                    Ciudad
                  </label>
                  <input
                    id="reg-city"
                    type="text"
                    placeholder="CDMX"
                    value={storeCity}
                    onChange={(e) => setStoreCity(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-[12px] font-bold text-[#111111]"
              >
                Correo electrónico
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                placeholder="tu@correo.mx"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="mb-1.5 block text-[12px] font-bold text-[#111111]"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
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
              {loading ? "Creando tu espacio..." : "Crear cuenta y entrar"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-4 text-center text-[13px] text-slate-500">
            ¿Ya tienes una cuenta en Chads?{" "}
            <Link
              href="/login"
              className="font-bold text-[#FF5500] hover:underline"
            >
              Iniciar sesión
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
