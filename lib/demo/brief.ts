import type { PlanTier } from "@/lib/plans/entitlements";
import type { EcommercePlatform } from "@/lib/types/database";

export const DEMO_ACCOUNT_EMAIL = "demo@chads.mx";
export const DEMO_BRIEF_COOKIE = "chads_demo_brief";

export interface DemoSellerInput {
  name: string;
  role: string;
  city: string;
}

export interface DemoClientBrief {
  primaryProduct: PlanTier;
  companyName: string;
  industry: string;
  brandColor: string;
  contactName: string;
  contactRole: string;
  city: string;
  phone: string;
  email: string;
  websiteUrl: string;
  ecommercePlatform: EcommercePlatform;
  branches: string[];
  sellers: DemoSellerInput[];
  profileHandle: string;
  teamCardCode: string;
  omniTagCode: string;
  salesId?: string;
  salesRepName?: string;
  salesRepEmail?: string;
  preparedAt: string;
}

export interface DemoIndustryPreset {
  id: string;
  label: string;
  recommendedPlan: PlanTier;
  companyName: string;
  industry: string;
  brandColor: string;
  contactName: string;
  contactRole: string;
  city: string;
  phone: string;
  email: string;
  websiteUrl: string;
  ecommercePlatform: EcommercePlatform;
  branches: string[];
  sellers: DemoSellerInput[];
}

export const DEMO_INDUSTRY_PRESETS: DemoIndustryPreset[] = [
  {
    id: "inmobiliaria",
    label: "Inmobiliaria / B2B",
    recommendedPlan: "teams",
    companyName: "Grupo Regio Desarrollos",
    industry: "Bienes Raíces & Desarrollos",
    brandColor: "#FF5500",
    contactName: "Alejandro Garza",
    contactRole: "Director Comercial",
    city: "Monterrey, NL",
    phone: "+52 81 2410 8890",
    email: "alejandro@gruporegio.mx",
    websiteUrl: "https://gruporegio.mx",
    ecommercePlatform: "shopify",
    branches: ["Showroom Valle Oriente", "Oficina San Pedro"],
    sellers: [
      { name: "Alejandro Garza", role: "Director Comercial", city: "Monterrey, NL" },
      { name: "Valeria Cantú", role: "Asesora Patrimonial", city: "San Pedro, NL" },
      { name: "Rodrigo Leal", role: "Ejecutivo de Preventas", city: "Monterrey, NL" },
    ],
  },
  {
    id: "retail-d2c",
    label: "Retail / Moda D2C",
    recommendedPlan: "omni",
    companyName: "Casa Nube Studio",
    industry: "Moda & Retail D2C",
    brandColor: "#111111",
    contactName: "Camila Mendoza",
    contactRole: "Head of Retail & Growth",
    city: "CDMX",
    phone: "+52 55 4120 7730",
    email: "camila@casanube.mx",
    websiteUrl: "https://casanube.mx",
    ecommercePlatform: "shopify",
    branches: ["Flagship Roma Norte", "Boutique Polanco"],
    sellers: [
      { name: "Camila Mendoza", role: "Head of Retail", city: "CDMX" },
      { name: "Diego Herrera", role: "Líder Flagship Roma", city: "CDMX" },
      { name: "Fernanda Ruiz", role: "Estilista Boutique Polanco", city: "CDMX" },
    ],
  },
  {
    id: "consultor",
    label: "Consultor / Independiente",
    recommendedPlan: "solo",
    companyName: "Vértice Estrategia",
    industry: "Consultoría & Servicios",
    brandColor: "#0F766E",
    contactName: "Mauricio Salgado",
    contactRole: "Socio Fundador",
    city: "Guadalajara, JAL",
    phone: "+52 33 1890 4421",
    email: "mauricio@verticeestrategia.mx",
    websiteUrl: "https://verticeestrategia.mx",
    ecommercePlatform: "tiendanube",
    branches: ["Oficina Providencia", "Sede Andares"],
    sellers: [
      { name: "Mauricio Salgado", role: "Socio Fundador", city: "Guadalajara, JAL" },
      { name: "Paola Navarro", role: "Consultora Senior", city: "Zapopan, JAL" },
      { name: "Luis Fernando Soto", role: "Alianzas Comerciales", city: "Guadalajara, JAL" },
    ],
  },
  {
    id: "automotriz",
    label: "Agencia / Salud / Servicios",
    recommendedPlan: "free",
    companyName: "Clínica Aura Dental",
    industry: "Salud & Bienestar",
    brandColor: "#1D4ED8",
    contactName: "Dra. Regina Morales",
    contactRole: "Directora Médica",
    city: "Querétaro, QRO",
    phone: "+52 44 2310 5590",
    email: "regina@clinicaaura.mx",
    websiteUrl: "https://clinicaaura.mx",
    ecommercePlatform: "tiendanube",
    branches: ["Sucursal Juriquilla", "Sucursal Centro Sur"],
    sellers: [
      { name: "Dra. Regina Morales", role: "Directora Médica", city: "Querétaro, QRO" },
      { name: "Dr. Iván Castillo", role: "Coordinador Clínico", city: "Querétaro, QRO" },
      { name: "Sofía Delgado", role: "Atención a Pacientes", city: "Querétaro, QRO" },
    ],
  },
];

export function sanitizeHexColor(input: string | undefined | null): string {
  const raw = (input ?? "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  return "#FF5500";
}

export function extractInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "528110000000";
  return digits.startsWith("52") ? digits : `52${digits}`;
}

export function parseDemoBriefCookie(raw: string | undefined | null): DemoClientBrief | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    const parsed = JSON.parse(decoded) as Partial<DemoClientBrief>;
    if (!parsed || typeof parsed.companyName !== "string" || !parsed.primaryProduct) {
      return null;
    }
    return {
      primaryProduct: parsed.primaryProduct,
      companyName: parsed.companyName,
      industry: parsed.industry ?? "Servicios Comerciales",
      brandColor: sanitizeHexColor(parsed.brandColor),
      contactName: parsed.contactName ?? "Contacto Principal",
      contactRole: parsed.contactRole ?? "Dirección Comercial",
      city: parsed.city ?? "Monterrey, NL",
      phone: parsed.phone ?? "+52 81 0000 0000",
      email: parsed.email ?? "contacto@cliente.mx",
      websiteUrl: parsed.websiteUrl ?? "https://chads.mx",
      ecommercePlatform: parsed.ecommercePlatform === "tiendanube" ? "tiendanube" : "shopify",
      branches: Array.isArray(parsed.branches) && parsed.branches.length > 0
        ? parsed.branches
        : ["Sucursal Principal", "Showroom Norte"],
      sellers: Array.isArray(parsed.sellers) && parsed.sellers.length > 0
        ? parsed.sellers
        : [{ name: parsed.contactName ?? "Ejecutivo", role: parsed.contactRole ?? "Comercial", city: parsed.city ?? "Monterrey, NL" }],
      profileHandle: parsed.profileHandle ?? "sofia-chads",
      teamCardCode: parsed.teamCardCode ?? "TM-001",
      omniTagCode: parsed.omniTagCode ?? "CHD-1001",
      salesId: typeof parsed.salesId === "string" ? parsed.salesId : "",
      salesRepName:
        typeof parsed.salesRepName === "string" ? parsed.salesRepName : "",
      salesRepEmail:
        typeof parsed.salesRepEmail === "string" ? parsed.salesRepEmail : "",
      preparedAt: parsed.preparedAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function readClientDemoBrief(): DemoClientBrief | null {
  if (typeof document === "undefined") return null;
  const pairs = document.cookie.split(";").map((c) => c.trim());
  const match = pairs.find((pair) => pair.startsWith(`${DEMO_BRIEF_COOKIE}=`));
  if (!match) return null;
  return parseDemoBriefCookie(match.slice(DEMO_BRIEF_COOKIE.length + 1));
}

export function buildIndustryDemoLeads(brief: {
  companyName: string;
  industry: string;
  city: string;
  contactName: string;
}) {
  const eventLabel = `Reunión ${brief.city.split(",")[0] ?? "México"}`;
  const now = Date.now();
  const h = 1000 * 60 * 60;

  return [
    {
      full_name: "Fernanda Lozano",
      email: "flozano@horizonte-mx.com",
      phone: "+52 81 3340 2219",
      company: "Grupo Horizonte",
      prospect_role: "Directora de Operaciones",
      interest: `Propuesta ${brief.industry}`,
      active_event_name: eventLabel,
      notes: `Escaneó la tarjeta NFC de ${brief.contactName} (${brief.companyName}). Pidió cotización formal para esta semana.`,
      stage: "followup" as const,
      source: "nfc_card" as const,
      next_followup_at: new Date(now + 4 * h).toISOString(),
      tags: ["Prioridad", "Cotización"],
      deal_value: 28500,
    },
    {
      full_name: "Eduardo Villalobos",
      email: "eduardo@nortecapital.mx",
      phone: "+52 55 4891 0042",
      company: "Norte Capital",
      prospect_role: "Socio Director",
      interest: `Reunión ejecutiva con ${brief.companyName}`,
      active_event_name: eventLabel,
      notes: "Guardó vCard directo desde la tarjeta digital y compartió su teléfono para agendar demo.",
      stage: "new" as const,
      source: "team_nfc" as const,
      next_followup_at: new Date(now + 18 * h).toISOString(),
      tags: ["Nuevo", "NFC"],
      deal_value: 42000,
    },
    {
      full_name: "Mariana Esquivel",
      email: "mesquivel@tallersur.mx",
      phone: "+52 33 2190 7781",
      company: "Taller Sur",
      prospect_role: "Gerente Comercial",
      interest: "Implementación para su equipo",
      active_event_name: "Networking Empresarial",
      notes: `Interesada en servicios de ${brief.companyName}; ya recibió brochure por WhatsApp.`,
      stage: "contacted" as const,
      source: "digital_card" as const,
      next_followup_at: new Date(now + 36 * h).toISOString(),
      tags: ["WhatsApp", "Seguimiento"],
      deal_value: 19200,
    },
    {
      full_name: "Javier Domínguez",
      email: "jdominguez@impulsomx.com",
      phone: "+52 81 1902 6640",
      company: "Impulso Comercial",
      prospect_role: "VP de Ventas",
      interest: `Contrato anual · ${brief.companyName}`,
      active_event_name: eventLabel,
      notes: "Propuesta aprobada tras seguimiento en 48h desde el toque NFC inicial.",
      stage: "won" as const,
      source: "nfc_card" as const,
      next_followup_at: null,
      tags: ["Cerrado", "VIP"],
      deal_value: 64000,
    },
  ];
}
