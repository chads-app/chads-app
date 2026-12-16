"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Store } from "lucide-react";
import { ChadsLogo } from "@/components/chads-logo";

export function OnboardingClient({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [brandName, setBrandName] = useState("");
  const [storeName, setStoreName] = useState("Sucursal Principal");
  const [storeCity, setStoreCity] = useState("CDMX");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand_name: brandName.trim(),
          store_name: storeName.trim(),
          store_city: storeCity.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "No pudimos crear tu organización.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Error de red al guardar tu marca.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-blueprint-grid min-h-screen font-lato text-[#111111]">
      <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-12">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.14)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#FF5500] via-[#FF7A33] to-transparent"
          />

          <div className="mb-6 space-y-2">
            <ChadsLogo variant="lockup" size="sm" />
            <span className="block pt-1 text-[11px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
              Configuración inicial
            </span>
            <h1 className="text-[24px] font-black tracking-[-0.03em] text-[#111111]">
              Crea tu espacio en Chads
            </h1>
            <p className="text-[13px] text-slate-500">
              Conectado como{" "}
              <span className="font-mono font-bold text-[#111111]">
                {userEmail}
              </span>
              .
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                Nombre o marca
              </label>
              <div className="relative">
                <Store className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  placeholder="Ej. Casa Ritual MX"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-[14px] text-[#111111] placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                  Sucursal / Equipo
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] text-[#111111] focus:border-[#FF5500] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[12px] font-bold text-[#111111]">
                  Ciudad
                </label>
                <input
                  type="text"
                  value={storeCity}
                  onChange={(e) => setStoreCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] text-[#111111] focus:border-[#FF5500] focus:outline-none"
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
              {loading ? "Creando espacio..." : "Entrar a Chads"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
