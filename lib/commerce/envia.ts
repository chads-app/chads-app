/**
 * Envia.com API v1 Client (Shipping Rates + Label Generation)
 *
 * Uses ENVIA_API_KEY + ENVIA_ENVIRONMENT ('sandbox' | 'production').
 * When ENVIA_API_KEY is not configured yet, returns realistic MX carrier quotes
 * and sandbox test labels clearly flagged with `mode: 'sandbox_fallback'` so the
 * full Storefront -> Back Office workflow can be tested immediately.
 */

export interface ShippingAddressInput {
  name: string;
  company?: string;
  email: string;
  phone: string;
  street: string;
  number: string;
  district: string; // colonia
  city: string;
  state: string; // 2-letter MX state code e.g. NL, CMX, JAL
  postalCode: string;
  country?: string;
  reference?: string;
}

export interface PackageDimensions {
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface EnviaRateOption {
  carrier: string;
  carrierLabel: string;
  service: string;
  serviceDescription: string;
  deliveryEstimate: string;
  totalPriceMxn: number;
  currency: "MXN";
  mode: "live" | "sandbox_fallback";
}

export interface EnviaLabelResult {
  ok: boolean;
  carrier: string;
  service: string;
  trackingNumber: string;
  labelUrl: string;
  trackUrl: string;
  mode: "live" | "sandbox_fallback";
}

const MX_STATE_CODES: Record<string, string> = {
  "nuevo leon": "NL",
  "nuevo león": "NL",
  nl: "NL",
  cdmx: "CX",
  "ciudad de mexico": "CX",
  "ciudad de méxico": "CX",
  cx: "CX",
  jalisco: "JA",
  jal: "JA",
  ja: "JA",
  "estado de mexico": "EM",
  "estado de méxico": "EM",
  edomex: "EM",
  em: "EM",
  queretaro: "QE",
  querétaro: "QE",
  qe: "QE",
  puebla: "PU",
  pu: "PU",
  yucatan: "YU",
  yucatán: "YU",
  yu: "YU",
  coahuila: "CO",
  co: "CO",
  guanajuato: "GT",
  gt: "GT",
};

export function normalizeMxStateCode(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (MX_STATE_CODES[clean]) return MX_STATE_CODES[clean];
  if (raw.trim().length === 2) return raw.trim().toUpperCase();
  return "CX";
}

function getEnviaBaseUrl(): string {
  const env = (process.env.ENVIA_ENVIRONMENT ?? "sandbox").toLowerCase();
  return env === "production"
    ? "https://api.envia.com"
    : "https://api-test.envia.com";
}

function getOriginAddress() {
  return {
    name: process.env.CHADS_ORIGIN_NAME || "Chads Fulfillment MX",
    company: "Chads",
    email: process.env.CHADS_ORIGIN_EMAIL || "envios@chads.mx",
    phone: process.env.CHADS_ORIGIN_PHONE || "8112345678",
    street: process.env.CHADS_ORIGIN_STREET || "Av. Ricardo Margain",
    number: process.env.CHADS_ORIGIN_NUMBER || "440",
    district: process.env.CHADS_ORIGIN_DISTRICT || "Valle del Campestre",
    city: process.env.CHADS_ORIGIN_CITY || "San Pedro Garza Garcia",
    state: process.env.CHADS_ORIGIN_STATE || "NL",
    country: "MX",
    postalCode: process.env.CHADS_ORIGIN_ZIP || "66265",
  };
}

function buildFallbackRates(postalCode: string, weightKg: number): EnviaRateOption[] {
  const isLocalMty = postalCode.startsWith("64") || postalCode.startsWith("66");
  const weightSurcharge = weightKg > 1 ? Math.ceil(weightKg - 1) * 28 : 0;

  return [
    {
      carrier: "estafeta",
      carrierLabel: "Estafeta",
      service: "ground",
      serviceDescription: "Terrestre Económico (2–4 días hábiles)",
      deliveryEstimate: isLocalMty ? "1–2 días hábiles" : "2–4 días hábiles",
      totalPriceMxn: (isLocalMty ? 99 : 139) + weightSurcharge,
      currency: "MXN",
      mode: "sandbox_fallback",
    },
    {
      carrier: "fedex",
      carrierLabel: "FedEx",
      service: "express_saver",
      serviceDescription: "FedEx Express Nacional (1–2 días hábiles)",
      deliveryEstimate: "1–2 días hábiles",
      totalPriceMxn: (isLocalMty ? 149 : 189) + weightSurcharge,
      currency: "MXN",
      mode: "sandbox_fallback",
    },
    {
      carrier: "dhl",
      carrierLabel: "DHL Express",
      service: "express",
      serviceDescription: "DHL Día Siguiente (24 h hábiles)",
      deliveryEstimate: "Siguiente día hábil",
      totalPriceMxn: (isLocalMty ? 179 : 229) + weightSurcharge,
      currency: "MXN",
      mode: "sandbox_fallback",
    },
  ];
}

export async function quoteEnviaRates(
  destination: ShippingAddressInput,
  pkg: PackageDimensions
): Promise<EnviaRateOption[]> {
  const apiKey = process.env.ENVIA_API_KEY;
  if (!apiKey) {
    return buildFallbackRates(destination.postalCode, pkg.weightKg);
  }

  const carriers = ["estafeta", "fedex", "dhl"];
  const origin = getOriginAddress();
  const baseUrl = getEnviaBaseUrl();

  const requests = carriers.map(async (carrier) => {
    try {
      const res = await fetch(`${baseUrl}/ship/rate/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          origin,
          destination: {
            name: destination.name || "Cliente Chads",
            company: destination.company || "",
            email: destination.email || "cliente@chads.mx",
            phone: destination.phone.replace(/\D/g, "").slice(-10) || "5512345678",
            street: destination.street || "Calle Principal",
            number: destination.number || "1",
            district: destination.district || "Centro",
            city: destination.city || "Monterrey",
            state: normalizeMxStateCode(destination.state),
            country: destination.country || "MX",
            postalCode: destination.postalCode.replace(/\D/g, "").slice(0, 5),
          },
          packages: [
            {
              content: "Tarjetas NFC Chads",
              amount: 1,
              type: "box",
              weight: Math.max(0.1, Number(pkg.weightKg.toFixed(2))),
              insurance: 0,
              declaredValue: 0,
              weightUnit: "KG",
              lengthUnit: "CM",
              dimensions: {
                length: Math.max(5, Math.round(pkg.lengthCm)),
                width: Math.max(5, Math.round(pkg.widthCm)),
                height: Math.max(1, Math.round(pkg.heightCm)),
              },
            },
          ],
          shipment: { carrier, type: 1 },
          settings: { currency: "MXN" },
        }),
      });

      if (!res.ok) return [];
      const json = (await res.json()) as {
        data?: Array<{
          carrier?: string;
          service?: string;
          serviceDescription?: string;
          deliveryEstimate?: string;
          totalPrice?: number;
        }>;
      };

      return (json.data ?? []).slice(0, 2).map(
        (r): EnviaRateOption => ({
          carrier: r.carrier || carrier,
          carrierLabel: (r.carrier || carrier).toUpperCase(),
          service: r.service || "ground",
          serviceDescription: r.serviceDescription || "Envío estándar",
          deliveryEstimate: r.deliveryEstimate || "2–4 días hábiles",
          totalPriceMxn: Math.ceil(Number(r.totalPrice ?? 149)),
          currency: "MXN",
          mode: "live",
        })
      );
    } catch {
      return [];
    }
  });

  const results = (await Promise.all(requests)).flat();
  if (results.length === 0) {
    return buildFallbackRates(destination.postalCode, pkg.weightKg);
  }

  return results.sort((a, b) => a.totalPriceMxn - b.totalPriceMxn).slice(0, 4);
}

export async function generateEnviaLabel(params: {
  orderNumber: string;
  destination: ShippingAddressInput;
  carrier: string;
  service: string;
  pkg: PackageDimensions;
}): Promise<EnviaLabelResult> {
  const apiKey = process.env.ENVIA_API_KEY;
  const carrier = params.carrier || "estafeta";
  const service = params.service || "ground";

  if (!apiKey) {
    const mockTracking = `ENV-${carrier.slice(0, 3).toUpperCase()}-${Date.now()
      .toString()
      .slice(-8)}`;
    return {
      ok: true,
      carrier,
      service,
      trackingNumber: mockTracking,
      labelUrl: `https://ship.envia.com/tracking?tracking=${encodeURIComponent(mockTracking)}`,
      trackUrl: `https://ship.envia.com/tracking?tracking=${encodeURIComponent(mockTracking)}`,
      mode: "sandbox_fallback",
    };
  }

  const baseUrl = getEnviaBaseUrl();
  const origin = getOriginAddress();

  const res = await fetch(`${baseUrl}/ship/generate/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      origin,
      destination: {
        name: params.destination.name,
        company: params.destination.company || "",
        email: params.destination.email,
        phone: params.destination.phone.replace(/\D/g, "").slice(-10),
        street: params.destination.street,
        number: params.destination.number || "S/N",
        district: params.destination.district || "Centro",
        city: params.destination.city,
        state: normalizeMxStateCode(params.destination.state),
        country: params.destination.country || "MX",
        postalCode: params.destination.postalCode.replace(/\D/g, "").slice(0, 5),
        reference: params.destination.reference || params.orderNumber,
      },
      packages: [
        {
          content: `Pedido ${params.orderNumber} · Tarjetas NFC Chads`,
          amount: 1,
          type: "box",
          weight: Math.max(0.1, Number(params.pkg.weightKg.toFixed(2))),
          insurance: 0,
          declaredValue: 0,
          weightUnit: "KG",
          lengthUnit: "CM",
          dimensions: {
            length: Math.max(5, Math.round(params.pkg.lengthCm)),
            width: Math.max(5, Math.round(params.pkg.widthCm)),
            height: Math.max(1, Math.round(params.pkg.heightCm)),
          },
        },
      ],
      shipment: { carrier, service, type: 1 },
      settings: {
        printFormat: "PDF",
        printSize: "STOCK_4X6",
        currency: "MXN",
      },
    }),
  });

  const json = (await res.json().catch(() => ({}))) as {
    data?: Array<{
      carrier?: string;
      service?: string;
      trackingNumber?: string;
      label?: string;
      trackUrl?: string;
    }>;
    error?: { message?: string };
  };

  const first = json.data?.[0];
  if (!res.ok || !first?.trackingNumber) {
    throw new Error(
      json.error?.message || "Envia.com no pudo generar la guía para este pedido."
    );
  }

  return {
    ok: true,
    carrier: first.carrier || carrier,
    service: first.service || service,
    trackingNumber: first.trackingNumber,
    labelUrl: first.label || first.trackUrl || "",
    trackUrl:
      first.trackUrl ||
      `https://ship.envia.com/tracking?tracking=${encodeURIComponent(first.trackingNumber)}`,
    mode: "live",
  };
}
