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
      "Comparte tu perfil en un toque con NFC y guarda cada prospecto en tu CRM.",
    audience: "Emprendedores y vendedores independientes",
    priceLabel: "$199 MXN / mes",
    maxNfcTags: 1,
    maxStores: 1,
    defaultRoute: "/dashboard/my-card",
    highlights: [
      "Todo lo de Chad Free + Mini CRM para dar seguimiento a clientes",
      "Elige 1 tarjeta NFC ($499) o llavero NFC ($399) sin reimprimir jamás",
      "Captura los datos de cada persona que escanea tu tarjeta",
      "Servicio opcional de personalización con tu nombre o marca (+$149)",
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
    audience: "Equipos comerciales y fuerza de ventas",
    priceLabel: "$890 MXN / mes",
    maxNfcTags: 25,
    maxStores: 5,
    defaultRoute: "/dashboard/team",
    highlights: [
      "Incluye mínimo 10 tarjetas o llaveros NFC (agrega extras cuando quieras)",
      "Reasigna tarjetas en 1 clic si cambia un vendedor, sin reimprimir",
      "Todos los contactos de tu equipo en un CRM compartido y medible",
      "Servicio opcional de personalización con logo y nombres del equipo",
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
    name: "Omni Chad",
    shortName: "Omni",
    tagline:
      "Conecta tus tiendas físicas con tu e-commerce y mide qué vendedor genera cada venta online.",
    audience: "Tiendas físicas y marcas en Shopify / Tiendanube",
    priceLabel: "$2,490 MXN / mes",
    maxNfcTags: null,
    maxStores: null,
    defaultRoute: "/dashboard",
    highlights: [
      "Combina tarjetas NFC, Mini Tótem de mostrador y llaveros en tienda",
      "Mide qué sucursal y vendedor generó cada venta en Shopify o Tiendanube",
      "Seguimiento por WhatsApp y cálculo de comisiones en tiempo real",
      "Servicio opcional de personalización con el branding de tu marca",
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
