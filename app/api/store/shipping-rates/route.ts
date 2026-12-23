import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getStoreProductBySku } from "@/lib/commerce/catalog";
import { quoteEnviaRates } from "@/lib/commerce/envia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RateRequestBody {
  postalCode?: string;
  city?: string;
  state?: string;
  items?: Array<{ sku: string; quantity: number }>;
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = (await request.json().catch(() => null)) as RateRequestBody | null;
    const postalCode = (body?.postalCode ?? "").replace(/\D/g, "").slice(0, 5);

    if (postalCode.length !== 5) {
      return NextResponse.json(
        { error: "Ingresa un Código Postal mexicano válido (5 dígitos)." },
        { status: 400 }
      );
    }

    let totalWeight = 0;
    let maxLen = 15;
    let maxWid = 10;
    let totalHeight = 0;

    for (const entry of body?.items ?? []) {
      const prod = getStoreProductBySku(entry.sku);
      if (!prod) continue;
      const qty = Math.max(1, Math.min(10000, Math.round(entry.quantity || 1)));
      totalWeight += prod.weightKg * qty;
      maxLen = Math.max(maxLen, prod.lengthCm);
      maxWid = Math.max(maxWid, prod.widthCm);
      totalHeight += prod.heightCm * qty;
    }

    const rates = await quoteEnviaRates(
      {
        name: "Cotización Chads",
        email: "envios@chads.mx",
        phone: "5512345678",
        street: "Centro",
        number: "1",
        district: "Centro",
        city: body?.city?.trim() || "Monterrey",
        state: body?.state?.trim() || "NL",
        postalCode,
        country: "MX",
      },
      {
        weightKg: Math.max(0.1, totalWeight || 0.2),
        lengthCm: maxLen,
        widthCm: maxWid,
        heightCm: Math.min(40, Math.max(2, totalHeight || 2)),
      }
    );

    metric("store.shipping.quoted", 1, {
      outcome: "success",
      mode: rates[0]?.mode ?? "sandbox_fallback",
    });

    return NextResponse.json({ ok: true, rates });
  } catch (error) {
    console.error("[api/store/shipping-rates] Error:", error);
    metric("store.shipping.quoted", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "No se pudieron cotizar los envíos en este momento." },
      { status: 500 }
    );
  } finally {
    metric("store.shipping.duration_ms", performance.now() - startedAt);
  }
}
