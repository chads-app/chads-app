import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import { normalizeEmail } from "@/lib/identity/normalize";
import type {
  DigitalProfileRow,
  ProfileBannerStyle,
  ProfileButtonShape,
  ProfileThemeStyle,
  SocialLinkItem,
} from "@/lib/types/database";
import { normalizeBookingConfig } from "@/lib/booking/calendar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HANDLE_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const VALID_THEMES: ReadonlySet<ProfileThemeStyle> = new Set([
  "light",
  "dark",
  "brand",
]);
const VALID_BANNERS: ReadonlySet<ProfileBannerStyle> = new Set([
  "solid",
  "gradient",
  "image",
]);
const VALID_BUTTON_SHAPES: ReadonlySet<ProfileButtonShape> = new Set([
  "pill",
  "rounded",
  "square",
]);

interface ProfileUpsertBody {
  id?: string;
  org_id?: string;
  handle?: string;
  display_name?: string;
  job_title?: string | null;
  company_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  logo_url?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  website_url?: string | null;
  website_label?: string | null;
  accent_color?: string;
  theme_style?: ProfileThemeStyle;
  banner_style?: ProfileBannerStyle;
  banner_secondary_color?: string | null;
  banner_image_url?: string | null;
  button_shape?: ProfileButtonShape;
  social_links?: SocialLinkItem[];
  lead_capture_enabled?: boolean;
  booking_enabled?: boolean;
  booking_config?: Record<string, unknown> | null;
  ai_concierge_enabled?: boolean;
  ai_context?: string | null;
  is_public?: boolean;
}

function sanitizeAvatar(
  raw: string | null | undefined,
  maxBytes = 150_000
): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  if (trimmed.startsWith("data:image/")) {
    if (trimmed.length > maxBytes) return null;
    return DATA_IMAGE_RE.test(trimmed) ? trimmed : null;
  }
  return sanitizeOptionalHttps(trimmed);
}

function sanitizeOptionalHttps(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return null;
  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeLinks(raw: unknown): SocialLinkItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: SocialLinkItem[] = [];
  for (const item of raw.slice(0, 8)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const label = typeof rec.label === "string" ? rec.label.trim().slice(0, 40) : "";
    const url = sanitizeOptionalHttps(
      typeof rec.url === "string" ? rec.url : null
    );
    if (label && url) {
      cleaned.push({ label, url });
    }
  }
  return cleaned;
}

/**
 * Create or Update Digital Profile (`POST /api/profiles`)
 * Powers Chad Free, Chad Solo, and individual profiles across all plans under RLS.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("profile.saved", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as ProfileUpsertBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      return NextResponse.json(
        { error: "org_id válido es requerido." },
        { status: 400 }
      );
    }

    const handle = (body.handle ?? "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!HANDLE_RE.test(handle)) {
      return NextResponse.json(
        {
          error:
            "El enlace público (handle) debe tener 2–49 caracteres en minúsculas, números o guiones (ej. erik-rowe).",
        },
        { status: 400 }
      );
    }

    const displayName = body.display_name?.trim() ?? "";
    if (displayName.length < 2) {
      return NextResponse.json(
        { error: "Ingresa tu nombre completo o nombre de marca." },
        { status: 400 }
      );
    }

    const accentColor = (body.accent_color ?? "#FF5500").trim().toUpperCase();
    if (!HEX_COLOR_RE.test(accentColor)) {
      return NextResponse.json(
        { error: "Color inválido. Usa formato hexadecimal (#FF5500)." },
        { status: 400 }
      );
    }

    const themeStyle: ProfileThemeStyle =
      body.theme_style && VALID_THEMES.has(body.theme_style)
        ? body.theme_style
        : "light";

    const bannerStyle: ProfileBannerStyle =
      body.banner_style && VALID_BANNERS.has(body.banner_style)
        ? body.banner_style
        : "gradient";

    const rawSecondary = (body.banner_secondary_color ?? "#111111")
      .trim()
      .toUpperCase();
    const bannerSecondaryColor = HEX_COLOR_RE.test(rawSecondary)
      ? rawSecondary
      : "#111111";

    const buttonShape: ProfileButtonShape =
      body.button_shape && VALID_BUTTON_SHAPES.has(body.button_shape)
        ? body.button_shape
        : "rounded";

    const payload: Partial<DigitalProfileRow> = {
      handle,
      display_name: displayName,
      job_title: body.job_title?.trim() || null,
      company_name: body.company_name?.trim() || null,
      bio: body.bio?.trim().slice(0, 280) || null,
      avatar_url: sanitizeAvatar(body.avatar_url),
      phone: body.phone?.trim() || null,
      whatsapp: body.whatsapp?.trim() || null,
      email: body.email?.trim() ? normalizeEmail(body.email) : null,
      website_url: sanitizeOptionalHttps(body.website_url),
      website_label: body.website_label?.trim().slice(0, 40) || "Sitio web",
      accent_color: accentColor,
      theme_style: themeStyle,
      banner_style: bannerStyle,
      banner_secondary_color: bannerSecondaryColor,
      banner_image_url: sanitizeAvatar(body.banner_image_url, 260_000),
      button_shape: buttonShape,
      social_links: sanitizeLinks(body.social_links),
      lead_capture_enabled:
        typeof body.lead_capture_enabled === "boolean"
          ? body.lead_capture_enabled
          : true,
      booking_enabled:
        typeof body.booking_enabled === "boolean" ? body.booking_enabled : false,
      booking_config: normalizeBookingConfig(body.booking_config) as unknown as Record<
        string,
        unknown
      >,
      ai_concierge_enabled:
        typeof body.ai_concierge_enabled === "boolean"
          ? body.ai_concierge_enabled
          : false,
      ai_context: body.ai_context?.trim().slice(0, 1000) || null,
      is_public: typeof body.is_public === "boolean" ? body.is_public : true,
    };

    let previousHandle: string | null = null;
    if (isValidUuid(body.id)) {
      const { data: existing } = await supabase
        .from("digital_profiles")
        .select("handle")
        .eq("id", body.id)
        .eq("org_id", body.org_id)
        .maybeSingle();
      previousHandle = existing?.handle ?? null;
    }

    const query = isValidUuid(body.id)
      ? supabase
          .from("digital_profiles")
          .update(payload)
          .eq("id", body.id)
          .eq("org_id", body.org_id)
          .select("*")
          .single()
      : supabase
          .from("digital_profiles")
          .insert({
            ...payload,
            org_id: body.org_id,
            user_id: user.id,
            handle,
            display_name: displayName,
          })
          .select("*")
          .single();

    const { data: saved, error } = await query;

    if (error || !saved) {
      if (error?.code === "23505") {
        metric("profile.saved", 1, { outcome: "duplicate_handle" });
        return NextResponse.json(
          { error: `El enlace /u/${handle} ya está ocupado. Prueba con otro.` },
          { status: 409 }
        );
      }
      metric("profile.saved", 1, { outcome: "db_error" });
      return NextResponse.json(
        { error: "No se pudo guardar tu perfil digital." },
        { status: 500 }
      );
    }

    if (body.logo_url !== undefined) {
      const sanitizedLogo = sanitizeAvatar(body.logo_url, 180_000);
      await supabase
        .from("organizations")
        .update({ brand_logo_url: sanitizedLogo })
        .eq("id", body.org_id);
    }

    revalidateTag(`profile:${saved.handle}`);
    revalidatePath(`/u/${saved.handle}`);
    if (previousHandle && previousHandle !== saved.handle) {
      revalidateTag(`profile:${previousHandle}`);
      revalidatePath(`/u/${previousHandle}`);
    }

    metric("profile.saved", 1, { outcome: "success" });
    return NextResponse.json({ ok: true, profile: saved });
  } catch (error) {
    console.error("[api/profiles] Error:", error);
    metric("profile.saved", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al guardar tu perfil." },
      { status: 500 }
    );
  } finally {
    metric("profile.save.duration_ms", performance.now() - startedAt);
  }
}
