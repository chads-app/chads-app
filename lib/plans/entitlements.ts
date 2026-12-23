export type PlanTier = "free" | "solo" | "teams" | "omni";

export type PlanFeature =
  | "publicProfile"
  | "soloNfcCard"
  | "miniCrm"
  | "teamsSuite"
  | "omniPhygital"
  | "devStudio";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  shortName: string;
  tagline: string;
  audience: string;
  priceLabel: string;
  monthlyPriceMxn: number;
  annualPriceMxn: number;
  annualSavingsMxn: number;
  aiScansPerMonth: number | null;
  maxNfcTags: number | null;
  maxStores: number | null;
  defaultRoute: string;
  highlights: string[];
  features: Record<PlanFeature, boolean>;
}

export const PLAN_TIERS: readonly PlanTier[] = [
  "free",
  "solo",
  "teams",
  "omni",
] as const;

export const PLAN_CONFIG: Record<PlanTier, PlanDefinition> = {
  free: {
    tier: "free",
    name: "Chad Free",
    shortName: "Free",
    tagline: "Tu tarjeta de presentación digital lista para compartir en segundos.",
    audience: "Profesionales y freelancers",
    priceLabel: "$0 MXN / mes",
    monthlyPriceMxn: 0,
    annualPriceMxn: 0,
    annualSavingsMxn: 0,
    aiScansPerMonth: 0,
    maxNfcTags: 0,
    maxStores: 0,
    defaultRoute: "/dashboard/profile",
    highlights: [
      "Tu enlace personal (id.chads.mx/u/tu-nombre) y código QR",
      "Botones directos a WhatsApp, teléfono, correo y redes",
      "Tus clientes guardan tu contacto en su celular en 1 toque",
      "Portada, foto, color y tema totalmente personalizables",
    ],
    features: {
      publicProfile: true,
      soloNfcCard: false,
      miniCrm: false,
      teamsSuite: false,
      omniPhygital: false,
      devStudio: false,
    },
  },
  solo: {
    tier: "solo",
    name: "Chad Solo",
    shortName: "Solo",
    tagline:
      "Comparte tu perfil sin volver a imprimir tarjetas y da seguimiento a tus contactos con IA.",
    audience: "Emprendedores y vendedores independientes",
    priceLabel: "$99 MXN / mes",
    monthlyPriceMxn: 99,
    annualPriceMxn: 990,
    annualSavingsMxn: 198,
    aiScansPerMonth: 50,
    maxNfcTags: 1,
    maxStores: 1,
    defaultRoute: "/dashboard/my-card",
    highlights: [
      "CRM basado en tus registros en Chads para dar seguimiento a cada prospecto",
      "Sin reimprimir tarjetas físicas jamás — actualiza tus datos cuando quieras",
      "Captura con IA (50 escaneos/mes) tomando foto a tarjetas de presentación o datos de tus contactos",
      "Tu tarjeta física ($499 pago único) incluye el 1er mes de Chad Solo",
    ],
    features: {
      publicProfile: true,
      soloNfcCard: true,
      miniCrm: true,
      teamsSuite: false,
      omniPhygital: false,
      devStudio: false,
    },
  },
  teams: {
    tier: "teams",
    name: "Chad Teams",
    shortName: "Teams",
    tagline:
      "Controla las tarjetas y contactos de todo tu equipo comercial desde un solo panel.",
    audience: "Equipos comerciales, expos y restaurantes",
    priceLabel: "$890 MXN / mes",
    monthlyPriceMxn: 890,
    annualPriceMxn: 8900,
    annualSavingsMxn: 1780,
    aiScansPerMonth: 500,
    maxNfcTags: 25,
    maxStores: 5,
    defaultRoute: "/dashboard/team",
    highlights: [
      "Preparamos tu operación con diseño para Expos, Restaurantes, Ventas en mostrador o eventos de networking",
      "Sin reimprimir tarjetas físicas jamás: reasigna en 1 clic si cambia un vendedor",
      "CRM compartido con captura con IA y seguimiento de todo tu equipo",
      "Personalización opcional con el logo y nombres de tu equipo",
    ],
    features: {
      publicProfile: true,
      soloNfcCard: true,
      miniCrm: true,
      teamsSuite: true,
      omniPhygital: false,
      devStudio: false,
    },
  },
  omni: {
    tier: "omni",
    name: "Chads Enterprise",
    shortName: "Enterprise",
    tagline:
      "Implementación a la medida para operaciones multi-sucursal o marcas con tiendas físicas y e-commerce.",
    audience: "Cadenas, franquicias y marcas con tienda física + online",
    priceLabel: "A la medida",
    monthlyPriceMxn: 0,
    annualPriceMxn: 0,
    annualSavingsMxn: 0,
    aiScansPerMonth: null,
    maxNfcTags: null,
    maxStores: null,
    defaultRoute: "/dashboard",
    highlights: [
      "Operación multi-sucursal con tarjetas, tótems de mostrador y llaveros personalizados",
      "Conexión con Shopify o Tiendanube para medir qué vendedor y sucursal genera cada venta online",
      "Cálculo automático de comisiones y seguimiento por WhatsApp",
      "Acompañamiento dedicado e implementación llave en mano",
    ],
    features: {
      publicProfile: true,
      soloNfcCard: true,
      miniCrm: true,
      teamsSuite: true,
      omniPhygital: true,
      devStudio: true,
    },
  },
};

export function normalizePlanTier(raw: string | null | undefined): PlanTier {
  if (raw === "free" || raw === "solo" || raw === "teams" || raw === "omni") {
    return raw;
  }
  return "free";
}

export function getPlanConfig(tier: PlanTier): PlanDefinition {
  return PLAN_CONFIG[tier] ?? PLAN_CONFIG.free;
}

export function hasPlanFeature(tier: PlanTier, feature: PlanFeature): boolean {
  return getPlanConfig(tier).features[feature];
}
