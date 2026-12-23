import type { PlanTier } from "@/lib/plans/entitlements";
import type { NfcCardFinish, NfcDeviceType } from "@/lib/types/database";

export interface StoreProduct {
  sku: string;
  name: string;
  tagline: string;
  description: string;
  priceMxn: number;
  planTier: PlanTier;
  deviceType: NfcDeviceType;
  tagsIncluded: number;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  badge?: string;
  popular?: boolean;
  features: string[];
}

export interface CartOrderItem {
  sku: string;
  name: string;
  quantity: number;
  unitPriceMxn: number;
  planTier: PlanTier;
  deviceType: NfcDeviceType;
  cardFinish: NfcCardFinish;
  printedName: string;
  tagsIncluded: number;
}

export const STORE_PRODUCTS: StoreProduct[] = [
  // =========================================================================
  // CHAD SOLO (1 tarjeta o llavero + servicio opcional de personalización)
  // =========================================================================
  {
    sku: "CHADS-SOLO-CARD",
    name: "Chad Solo · Tarjeta física (incluye 1er mes)",
    tagline: "Tarjeta física sin reimprimir jamás + 1er mes de Chad Solo",
    description:
      "1 tarjeta física CHADS + 1er mes de Chad Solo (perfil digital, CRM basado en tus registros y captura con IA).",
    priceMxn: 499,
    planTier: "solo",
    deviceType: "card",
    tagsIncluded: 1,
    weightKg: 0.08,
    lengthCm: 15,
    widthCm: 10,
    heightCm: 2,
    badge: "Más vendida",
    popular: true,
    features: [
      "1 Tarjeta física lista para usar sin reimprimir jamás",
      "Incluye 1er mes de Chad Solo (después $99 MXN/mes)",
      "QR de respaldo al reverso",
    ],
  },
  {
    sku: "CHADS-SOLO-KEYCHAIN",
    name: "Chad Solo · Llavero físico (incluye 1er mes)",
    tagline: "Llavero físico resistente al agua + 1er mes de Chad Solo",
    description:
      "1 llavero compacto con argolla metálica + 1er mes de Chad Solo para compartir tu contacto en un toque.",
    priceMxn: 399,
    planTier: "solo",
    deviceType: "keychain",
    tagsIncluded: 1,
    weightKg: 0.06,
    lengthCm: 12,
    widthCm: 10,
    heightCm: 2,
    features: [
      "1 Llavero físico con argolla metálica",
      "Incluye 1er mes de Chad Solo (después $99 MXN/mes)",
      "CRM y captura con IA incluidos",
    ],
  },
  {
    sku: "CHADS-SOLO-STICKER",
    name: "Chad Solo · Sticker NFC",
    tagline: "Adhesivo 3M antimetal + Mini CRM",
    description:
      "Disco NFC ultradelgado con capa antimetal para pegar detrás de cualquier teléfono o mostrador.",
    priceMxn: 249,
    planTier: "solo",
    deviceType: "sticker",
    tagsIncluded: 1,
    weightKg: 0.04,
    lengthCm: 12,
    widthCm: 10,
    heightCm: 1,
    features: [
      "1 Sticker NFC antimetal 3M",
      "Plan Chad Solo activado al instante",
      "Cambia el enlace cuando quieras",
    ],
  },

  // =========================================================================
  // CHAD TEAMS (Mínimo 10 tarjetas o llaveros incluidos + unidades adicionales)
  // =========================================================================
  {
    sku: "CHADS-TEAMS-10",
    name: "Chad Teams · Pack Base 10 Tarjetas NFC",
    tagline: "Mínimo 10 tarjetas B2B + panel de Dirección Comercial",
    description:
      "10 tarjetas PVC corporativas con código permanente, reasignación en 1 clic, PIN por vendedor, Check-in GPS y Escáner OCR.",
    priceMxn: 4490,
    planTier: "teams",
    deviceType: "card",
    tagsIncluded: 10,
    weightKg: 0.35,
    lengthCm: 20,
    widthCm: 14,
    heightCm: 4,
    badge: "Equipos B2B",
    features: [
      "10 tarjetas NFC B2B reasignables en 1 clic",
      "Panel Dirección Comercial + Leads por Evento",
      "Check-in GPS + Escáner OCR de tarjetas de papel",
    ],
  },
  {
    sku: "CHADS-TEAMS-10-KEYCHAIN",
    name: "Chad Teams · Pack Base 10 Llaveros NFC",
    tagline: "Mínimo 10 llaveros B2B + panel de Dirección Comercial",
    description:
      "10 llaveros NFC corporativos resistentes al agua con toda la suite B2B de Chad Teams.",
    priceMxn: 3990,
    planTier: "teams",
    deviceType: "keychain",
    tagsIncluded: 10,
    weightKg: 0.32,
    lengthCm: 20,
    widthCm: 14,
    heightCm: 4,
    features: [
      "10 llaveros NFC B2B reasignables en 1 clic",
      "CRM compartido y métricas por ejecutivo",
      "Facturación CFDI 4.0 incluida",
    ],
  },
  {
    sku: "CHADS-TEAMS-EXTRA-CARD",
    name: "Tarjeta NFC adicional · Chad Teams",
    tagline: "Agrega tantas tarjetas extra como necesite tu equipo",
    description:
      "Tarjeta NFC B2B adicional vinculada a tu flota de Chad Teams.",
    priceMxn: 349,
    planTier: "teams",
    deviceType: "card",
    tagsIncluded: 1,
    weightKg: 0.03,
    lengthCm: 10,
    widthCm: 7,
    heightCm: 0.5,
    features: ["1 Tarjeta NFC B2B adicional reasignable"],
  },
  {
    sku: "CHADS-TEAMS-EXTRA-KEYCHAIN",
    name: "Llavero NFC adicional · Chad Teams",
    tagline: "Agrega tantos llaveros extra como necesite tu equipo",
    description:
      "Llavero NFC B2B adicional vinculado a tu flota de Chad Teams.",
    priceMxn: 299,
    planTier: "teams",
    deviceType: "keychain",
    tagsIncluded: 1,
    weightKg: 0.03,
    lengthCm: 8,
    widthCm: 6,
    heightCm: 0.5,
    features: ["1 Llavero NFC B2B adicional reasignable"],
  },
  {
    sku: "CHADS-TEAMS-25",
    name: "Pack Chad Teams · 25 Tarjetas B2B",
    tagline: "Fuerza de ventas multi-sucursal",
    description:
      "25 tarjetas NFC corporativas listas para operar con soporte prioritario y factura CFDI 4.0.",
    priceMxn: 8990,
    planTier: "teams",
    deviceType: "card",
    tagsIncluded: 25,
    weightKg: 0.7,
    lengthCm: 24,
    widthCm: 16,
    heightCm: 6,
    features: [
      "25 tarjetas NFC B2B con reasignación inmediata",
      "Modo Expo para ferias + PIN cifrado por ejecutivo",
      "Envío express y facturación CFDI 4.0",
    ],
  },

  // =========================================================================
  // OMNI CHAD (Licencia + opciones combinables: Tarjetas, Mini Tótem y Llaveros)
  // =========================================================================
  {
    sku: "CHADS-OMNI-LICENSE",
    name: "Omni Chad · Activación y Plataforma Phygital",
    tagline: "Atribución Tiendanube/Shopify + WhatsApp Bridge + $ chads dev",
    description:
      "Licencia base Omni Chad con Identity Graph, pixel de atribución, webhooks de ecommerce y consola técnica.",
    priceMxn: 2490,
    planTier: "omni",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0.01,
    lengthCm: 10,
    widthCm: 10,
    heightCm: 1,
    badge: "Retail D2C",
    features: [
      "Atribución verificada en Tiendanube y Shopify",
      "WhatsApp Bridge + chads-pixel.js + Identity Graph",
      "Consola técnica $ chads dev + logs auditables",
    ],
  },
  {
    sku: "CHADS-OMNI-CARD",
    name: "Tarjeta NFC · Omni Chad",
    tagline: "Chip antifraude para staff y asesores de piso",
    description:
      "Tarjeta NFC Omni Chad con atribución por vendedor y sucursal.",
    priceMxn: 349,
    planTier: "omni",
    deviceType: "card",
    tagsIncluded: 1,
    weightKg: 0.03,
    lengthCm: 10,
    widthCm: 7,
    heightCm: 0.5,
    features: ["1 Tarjeta NFC antifraude para asesores en tienda"],
  },
  {
    sku: "CHADS-OMNI-TOTEM",
    name: "Mini Tótem NFC de mostrador · Omni Chad",
    tagline: "Display físico NFC + QR para caja o punto de venta",
    description:
      "Mini Tótem acrílico/mate de mostrador con chip NFC integrado para capturar leads y atribuir ventas en punto físico.",
    priceMxn: 890,
    planTier: "omni",
    deviceType: "totem",
    tagsIncluded: 1,
    weightKg: 0.28,
    lengthCm: 18,
    widthCm: 12,
    heightCm: 8,
    features: ["1 Mini Tótem NFC de escritorio/mostrador listo para POS"],
  },
  {
    sku: "CHADS-OMNI-KEYCHAIN",
    name: "Llavero NFC · Omni Chad",
    tagline: "Resina epóxica NFC para staff móvil y entregas",
    description:
      "Llavero NFC Omni Chad para atribución en entregas, eventos y piso de venta.",
    priceMxn: 299,
    planTier: "omni",
    deviceType: "keychain",
    tagsIncluded: 1,
    weightKg: 0.03,
    lengthCm: 8,
    widthCm: 6,
    heightCm: 0.5,
    features: ["1 Llavero NFC antifraude Omni Chad"],
  },
  {
    sku: "CHADS-OMNI-KIT",
    name: "Kit Piloto · Omni Chad Retail",
    tagline: "Atribución Phygital Tiendanube & Shopify",
    description:
      "15 dispositivos NFC para cajas/mostradores + consola técnica $ chads dev, WhatsApp Bridge, pixel y comisiones por sucursal.",
    priceMxn: 6900,
    planTier: "omni",
    deviceType: "card",
    tagsIncluded: 15,
    weightKg: 0.55,
    lengthCm: 22,
    widthCm: 16,
    heightCm: 5,
    badge: "Retail D2C",
    features: [
      "15 tags NFC antifraude para sucursales y vendedores",
      "Atribución verificada en Tiendanube y Shopify",
      "Consola técnica $ chads dev + logs en tiempo real",
    ],
  },

  // =========================================================================
  // SERVICIOS ADICIONALES DE PERSONALIZACIÓN (Opcionales en Solo, Teams, Omni)
  // =========================================================================
  {
    sku: "CHADS-CUSTOM-SOLO",
    name: "Servicio de Personalización · Chad Solo",
    tagline: "Personalización con tu logo y nombre en la tarjeta",
    description:
      "Personalización individual de tu tarjeta o llavero CHADS con el logo de tu empresa y el nombre que aparecerá en la tarjeta.",
    priceMxn: 149,
    planTier: "solo",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0,
    lengthCm: 1,
    widthCm: 1,
    heightCm: 1,
    features: ["Logo de empresa y nombre personalizado en tu tarjeta o llavero"],
  },
  {
    sku: "CHADS-CUSTOM-TEAMS",
    name: "Servicio de Personalización Corporativa · Chad Teams",
    tagline: "Branding de empresa y nombres por ejecutivo en todo tu lote",
    description:
      "Personalización integral de tu flota de tarjetas o llaveros Chad Teams con el logotipo y nombres de tu equipo.",
    priceMxn: 990,
    planTier: "teams",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0,
    lengthCm: 1,
    widthCm: 1,
    heightCm: 1,
    features: ["Logotipo corporativo + nombres individuales en todo el pedido"],
  },
  {
    sku: "CHADS-CUSTOM-OMNI",
    name: "Servicio de Personalización Retail · Omni Chad",
    tagline: "Diseño de marca en Tarjetas, Mini Tótem y Llaveros",
    description:
      "Personalización completa con tu identidad de marca en todas las tarjetas, mini tótems y llaveros de tu pedido Omni Chad.",
    priceMxn: 1290,
    planTier: "omni",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0,
    lengthCm: 1,
    widthCm: 1,
    heightCm: 1,
    features: ["Branding retail en tarjetas, mini tótems y llaveros del pedido"],
  },

  // =========================================================================
  // ANUALIDADES (12 meses con 2 meses gratis)
  // =========================================================================
  {
    sku: "CHADS-ANNUAL-SOLO",
    name: "Anualidad Chad Solo (12 meses · 2 meses gratis)",
    tagline: "CRM basado en registros + 50 escaneos IA/mes todo el año",
    description:
      "Suscripción anual de Chad Solo (pagas 10 meses, recibes 12 meses completos de CRM y captura con IA).",
    priceMxn: 990,
    planTier: "solo",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0,
    lengthCm: 1,
    widthCm: 1,
    heightCm: 1,
    features: [
      "12 meses de Chad Solo por $990 MXN (ahorras $198 MXN)",
      "CRM basado en tus registros + 50 escaneos con IA al mes",
    ],
  },
  {
    sku: "CHADS-ANNUAL-TEAMS",
    name: "Anualidad Chad Teams (12 meses · 2 meses gratis)",
    tagline: "Operación B2B y CRM compartido todo el año",
    description:
      "Suscripción anual de Chad Teams (pagas 10 meses, recibes 12 meses completos para tu equipo).",
    priceMxn: 8900,
    planTier: "teams",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0,
    lengthCm: 1,
    widthCm: 1,
    heightCm: 1,
    features: [
      "12 meses de Chad Teams por $8,900 MXN (ahorras $1,780 MXN)",
      "Operación diseñada para expos, restaurantes, mostrador y networking",
    ],
  },
  {
    sku: "CHADS-ANNUAL-OMNI",
    name: "Anualidad Omni Chad (12 meses · 2 meses gratis)",
    tagline: "Plataforma Phygital y atribución retail todo el año",
    description:
      "Suscripción anual de Omni Chad (pagas 10 meses, recibes 12 meses completos de plataforma phygital).",
    priceMxn: 24900,
    planTier: "omni",
    deviceType: "service",
    tagsIncluded: 0,
    weightKg: 0,
    lengthCm: 1,
    widthCm: 1,
    heightCm: 1,
    features: [
      "12 meses de Omni Chad por $24,900 MXN (ahorras $4,980 MXN)",
      "Atribución verificada en Shopify / Tiendanube + comisiones",
    ],
  },
];

export function getStoreProductBySku(sku: string): StoreProduct | undefined {
  return STORE_PRODUCTS.find((p) => p.sku === sku);
}

const PLAN_PRIORITY: Record<PlanTier, number> = {
  free: 0,
  solo: 1,
  teams: 2,
  omni: 3,
};

export function resolveHighestPlanTier(items: CartOrderItem[]): PlanTier {
  let highest: PlanTier = "solo";
  for (const item of items) {
    if (PLAN_PRIORITY[item.planTier] > PLAN_PRIORITY[highest]) {
      highest = item.planTier;
    }
  }
  return highest;
}
