import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { normalizeTagCode } from "@/lib/nfc/crypto";
import { ChadsLogo } from "@/components/chads-logo";
import { ActivateCardClient } from "./activate-card-client";

export const dynamic = "force-dynamic";

interface ActivatePageProps {
  params: Promise<{ tag_code: string }>;
}

const DEVICE_LABELS: Record<string, string> = {
  card: "Tarjeta NFC Oficial",
  keychain: "Llavero NFC Oficial",
  sticker: "Sticker NFC Oficial",
};

const FINISH_LABELS: Record<string, string> = {
  matte_black: "Negro Mate",
  chads_orange: "Naranja Chads",
  frost_white: "Blanco Frost",
};

export default async function ActivateCardPage({ params }: ActivatePageProps) {
  const { tag_code: rawTagCode } = await params;
  const tagCode = normalizeTagCode(rawTagCode);

  if (!tagCode) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 font-lato text-[#111111]">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
          <div className="mb-5 flex justify-center">
            <ChadsLogo variant="lockup" size="sm" />
          </div>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-black text-[#111111]">
            Código de tarjeta inválido
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            El código escaneado no tiene un formato válido de Chads.
          </p>
          <Link
            href="/store"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#FF5500] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#C2410C]"
          >
            Adquirir tarjeta oficial Chads
          </Link>
        </div>
      </div>
    );
  }

  const admin = getSupabaseAdmin();
  const [{ data: inv }, supabase] = await Promise.all([
    admin
      .from("nfc_factory_inventory")
      .select("tag_code, device_type, card_finish, plan_tier, status")
      .eq("tag_code", tagCode)
      .maybeSingle(),
    createSupabaseServerClient(),
  ]);

  if (!inv || inv.status !== "unclaimed") {
    const alreadyClaimed = inv?.status === "claimed";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 font-lato text-[#111111]">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
          <div className="mb-5 flex justify-center">
            <ChadsLogo variant="lockup" size="sm" />
          </div>
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
              alreadyClaimed
                ? "bg-emerald-50 text-emerald-600"
                : "bg-red-50 text-red-600"
            }`}
          >
            {alreadyClaimed ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>
          <h1 className="mt-4 text-lg font-black text-[#111111]">
            {alreadyClaimed
              ? "Esta tarjeta Chads ya está activada"
              : "Tarjeta no reconocida"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {alreadyClaimed
              ? `El serial ${tagCode} ya se encuentra vinculado a una cuenta de Chads. Inicia sesión en tu portal para editarla.`
              : `El serial ${tagCode} no figura en el inventario oficial de fábrica de Chads o fue desactivado.`}
          </p>
          <div className="mt-6 flex justify-center gap-2.5">
            <Link
              href={alreadyClaimed ? "/dashboard/my-card" : "/store"}
              className="inline-flex items-center justify-center rounded-xl bg-[#FF5500] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#C2410C]"
            >
              {alreadyClaimed ? "Ir a mi tarjeta" : "Ver tarjetas oficiales"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <ActivateCardClient
      tagCode={inv.tag_code}
      deviceLabel={DEVICE_LABELS[inv.device_type] ?? "Tarjeta NFC Oficial"}
      finishLabel={FINISH_LABELS[inv.card_finish] ?? "Negro Mate"}
      planTier={inv.plan_tier}
      userEmail={user?.email ?? null}
    />
  );
}
