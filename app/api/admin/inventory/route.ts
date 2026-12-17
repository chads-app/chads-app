import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { isValidUuid } from "@/lib/nfc/crypto";
import {
  generateActivationPin,
  generateFactoryTagCode,
} from "@/lib/nfc/factory";
import { sanitizeCell } from "@/lib/security/sanitize";
import type {
  NfcCardFinish,
  NfcDeviceType,
  NfcFactoryInventoryStatus,
} from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_DEVICES = new Set<NfcDeviceType>(["card", "keychain", "sticker"]);
const VALID_FINISHES = new Set<NfcCardFinish>([
  "matte_black",
  "chads_orange",
  "frost_white",
]);
const VALID_PLANS = new Set<"solo" | "teams" | "omni">([
  "solo",
  "teams",
  "omni",
]);
const VALID_STATUSES = new Set<NfcFactoryInventoryStatus>([
  "unclaimed",
  "claimed",
  "revoked",
]);

export async function GET() {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso exclusivo para equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("nfc_factory_inventory")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, items: data ?? [] });
}

interface CreateBatchBody {
  quantity?: number;
  batch_label?: string;
  device_type?: NfcDeviceType;
  card_finish?: NfcCardFinish;
  plan_tier?: "solo" | "teams" | "omni";
}

export async function POST(request: NextRequest) {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso exclusivo para equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as CreateBatchBody | null;
  const quantity = Math.max(1, Math.min(200, Math.round(Number(body?.quantity ?? 10))));
  const deviceType: NfcDeviceType =
    body?.device_type && VALID_DEVICES.has(body.device_type)
      ? body.device_type
      : "card";
  const cardFinish: NfcCardFinish =
    body?.card_finish && VALID_FINISHES.has(body.card_finish)
      ? body.card_finish
      : "matte_black";
  const planTier: "solo" | "teams" | "omni" =
    body?.plan_tier && VALID_PLANS.has(body.plan_tier)
      ? body.plan_tier
      : "solo";
  const defaultBatch = `LOTE-${new Date().toISOString().slice(0, 10)}`;
  const batchLabel = sanitizeCell(body?.batch_label, 48) || defaultBatch;

  const seen = new Set<string>();
  const rows: Array<{
    tag_code: string;
    activation_pin: string;
    batch_label: string;
    device_type: NfcDeviceType;
    card_finish: NfcCardFinish;
    plan_tier: "solo" | "teams" | "omni";
    status: NfcFactoryInventoryStatus;
    created_by_email: string;
  }> = [];

  while (rows.length < quantity) {
    const code = generateFactoryTagCode(planTier);
    if (seen.has(code)) continue;
    seen.add(code);
    rows.push({
      tag_code: code,
      activation_pin: generateActivationPin(),
      batch_label: batchLabel,
      device_type: deviceType,
      card_finish: cardFinish,
      plan_tier: planTier,
      status: "unclaimed",
      created_by_email: session.email,
    });
  }

  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from("nfc_factory_inventory")
    .insert(rows)
    .select("*");

  if (error) {
    metric("admin.inventory.batch", 1, { outcome: "error" });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  metric("admin.inventory.batch", quantity, { outcome: "success", plan_tier: planTier });
  return NextResponse.json({ ok: true, items: data ?? [] }, { status: 201 });
}

interface PatchInventoryBody {
  id?: string;
  status?: NfcFactoryInventoryStatus;
}

export async function PATCH(request: NextRequest) {
  const session = await getInternalAdminSession();
  if (!session) {
    return NextResponse.json(
      { error: "Acceso exclusivo para equipo interno @chads.mx." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => null)) as PatchInventoryBody | null;
  if (!body?.id || !isValidUuid(body.id) || !body.status || !VALID_STATUSES.has(body.status)) {
    return NextResponse.json(
      { error: "id y status válidos requeridos." },
      { status: 400 }
    );
  }

  const admin = getSupabaseAdmin();
  const { data: current } = await admin
    .from("nfc_factory_inventory")
    .select("*")
    .eq("id", body.id)
    .maybeSingle();

  if (!current) {
    return NextResponse.json({ error: "Tarjeta no encontrada." }, { status: 404 });
  }

  const { data: updated, error } = await admin
    .from("nfc_factory_inventory")
    .update({ status: body.status })
    .eq("id", body.id)
    .select("*")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message ?? "No se pudo actualizar el estatus." },
      { status: 500 }
    );
  }

  // If revoking an already claimed card, immediately pause its live nfc_tags row
  if (current.claimed_tag_id) {
    await admin
      .from("nfc_tags")
      .update({ is_active: body.status !== "revoked" })
      .eq("id", current.claimed_tag_id);
  }

  revalidateTag(`nfc-tag:${current.tag_code}`);
  metric("admin.inventory.status", 1, { status: body.status });
  return NextResponse.json({ ok: true, item: updated });
}
