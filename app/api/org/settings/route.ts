import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/nfc/crypto";
import type { OrganizationRow } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

interface OrgSettingsPatchBody {
  org_id?: string;
  name?: string;
  attribution_window_days?: number;
  commission_rate?: number;
  brand_color?: string;
  brand_logo_url?: string | null;
  whatsapp_default_number?: string | null;
  rotate_webhook_secret?: boolean;
}

/**
 * RLS-protected Organization Settings Update (`PATCH /api/org/settings`)
 * Enforces `orgs_update_admin` policy (owner/admin only).
 */
export async function PATCH(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      metric("org.settings.updated", 1, { outcome: "unauthorized" });
      return NextResponse.json({ error: "No autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as OrgSettingsPatchBody | null;
    if (!body || !isValidUuid(body.org_id)) {
      metric("org.settings.updated", 1, { outcome: "invalid_payload" });
      return NextResponse.json(
        { error: "org_id válido es requerido." },
        { status: 400 }
      );
    }

    const updates: Partial<OrganizationRow> = {};

    if (typeof body.name === "string") {
      const cleaned = body.name.trim();
      if (cleaned.length < 2 || cleaned.length > 80) {
        return NextResponse.json(
          { error: "El nombre debe tener entre 2 y 80 caracteres." },
          { status: 400 }
        );
      }
      updates.name = cleaned;
    }

    if (typeof body.attribution_window_days === "number") {
      const days = Math.round(body.attribution_window_days);
      if (!Number.isFinite(days) || days < 1 || days > 90) {
        return NextResponse.json(
          { error: "La ventana de atribución debe estar entre 1 y 90 días." },
          { status: 400 }
        );
      }
      updates.attribution_window_days = days;
    }

    if (typeof body.commission_rate === "number") {
      if (
        !Number.isFinite(body.commission_rate) ||
        body.commission_rate < 0 ||
        body.commission_rate > 1
      ) {
        return NextResponse.json(
          { error: "La tasa de comisión debe estar entre 0% y 100%." },
          { status: 400 }
        );
      }
      updates.commission_rate = Math.round(body.commission_rate * 10000) / 10000;
    }

    if (typeof body.brand_color === "string") {
      const color = body.brand_color.trim().toUpperCase();
      if (!HEX_COLOR_RE.test(color)) {
        return NextResponse.json(
          { error: "Color de marca inválido. Usa formato hexadecimal (#FF5500)." },
          { status: 400 }
        );
      }
      updates.brand_color = color;
    }

    if (body.brand_logo_url !== undefined) {
      const rawLogo = body.brand_logo_url?.trim() ?? "";
      if (rawLogo === "") {
        updates.brand_logo_url = null;
      } else {
        try {
          const parsed = new URL(rawLogo);
          if (parsed.protocol !== "https:") {
            return NextResponse.json(
              { error: "La URL del logo debe usar https://." },
              { status: 400 }
            );
          }
          updates.brand_logo_url = parsed.toString();
        } catch {
          return NextResponse.json(
            { error: "URL del logo inválida." },
            { status: 400 }
          );
        }
      }
    }

    if (body.whatsapp_default_number !== undefined) {
      const rawWa = body.whatsapp_default_number?.trim() ?? "";
      updates.whatsapp_default_number = rawWa || null;
    }

    const rotatedSecret = body.rotate_webhook_secret === true;
    if (rotatedSecret) {
      updates.webhook_secret = crypto.randomBytes(24).toString("hex");
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No se enviaron cambios para guardar." },
        { status: 400 }
      );
    }

    const { data: updated, error } = await supabase
      .from("organizations")
      .update(updates)
      .eq("id", body.org_id)
      .select(
        "id, name, slug, webhook_secret, attribution_window_days, commission_rate, brand_color, brand_logo_url, whatsapp_default_number"
      )
      .maybeSingle();

    if (error) {
      const isForbidden = error.code === "42501";
      metric("org.settings.updated", 1, {
        outcome: isForbidden ? "forbidden" : "db_error",
      });
      return NextResponse.json(
        {
          error: isForbidden
            ? "Solo administradores u owners pueden actualizar la configuración."
            : "No se pudo guardar la configuración.",
        },
        { status: isForbidden ? 403 : 500 }
      );
    }

    if (!updated) {
      metric("org.settings.updated", 1, { outcome: "forbidden" });
      return NextResponse.json(
        { error: "Organización no encontrada o sin permisos de administrador." },
        { status: 403 }
      );
    }

    metric("org.settings.updated", 1, {
      outcome: "success",
      rotated_secret: String(rotatedSecret),
    });

    return NextResponse.json({ ok: true, org: updated });
  } catch (error) {
    console.error("[api/org/settings] Error:", error);
    metric("org.settings.updated", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Error interno al actualizar la configuración." },
      { status: 500 }
    );
  } finally {
    metric("org.settings.duration_ms", performance.now() - startedAt);
  }
}
