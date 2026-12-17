import crypto from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { generateActivationPin } from "@/lib/nfc/factory";
import type { CartOrderItem } from "@/lib/commerce/catalog";
import type { PlanTier } from "@/lib/plans/entitlements";

const PLAN_RANK: Record<PlanTier, number> = {
  free: 0,
  solo: 1,
  teams: 2,
  omni: 3,
};

/**
 * Automated Post-Payment Provisioning Engine
 *
 * Called when an Ecart Pay payment succeeds (or is confirmed in Back Office):
 * 1. Marks order `payment_status = 'paid'` & `fulfillment_status = 'to_encode'`
 * 2. Generates the exact NFC chip codes (`SOLO-XXXXXX` / `TM-XXXXXX` / `CHD-XXXXXX`)
 *    ready for the fulfillment team to encode onto the physical cards/keychains.
 * 3. If the order is linked to an existing org (or matches a registered user),
 *    upgrades `organizations.plan_tier` and registers the tags automatically.
 */
export async function provisionPaidStoreOrder(orderId: string): Promise<{
  ok: boolean;
  tagCodes: string[];
}> {
  const supabase = getSupabaseAdmin();

  const { data: order, error } = await supabase
    .from("store_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order) {
    return { ok: false, tagCodes: [] };
  }

  // Already provisioned -> idempotent return
  if (
    order.payment_status === "paid" &&
    Array.isArray(order.provisioned_tag_codes) &&
    order.provisioned_tag_codes.length > 0
  ) {
    return { ok: true, tagCodes: order.provisioned_tag_codes };
  }

  const items = Array.isArray(order.items)
    ? (order.items as unknown as CartOrderItem[])
    : [];

  const totalTagsNeeded = Math.max(
    1,
    items.reduce(
      (sum, item) =>
        sum + Math.max(0, item.tagsIncluded ?? 0) * Math.max(1, item.quantity || 1),
      0
    )
  );

  const prefix =
    order.plan_tier === "teams"
      ? "TM"
      : order.plan_tier === "omni"
        ? "CHD"
        : "SOLO";

  const generatedCodes: string[] = [];
  for (let i = 0; i < totalTagsNeeded; i += 1) {
    const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
    generatedCodes.push(`${prefix}-${suffix}`);
  }

  let linkedTagIdsByCode = new Map<string, string>();
  let claimedOrgId: string | null = null;

  // If org_id is associated, upgrade plan_tier and create live tag records
  if (order.org_id) {
    const { data: org } = await supabase
      .from("organizations")
      .select("id, slug, plan_tier")
      .eq("id", order.org_id)
      .maybeSingle();

    if (org) {
      claimedOrgId = org.id;
      const currentTier = (org.plan_tier as PlanTier) || "free";
      const targetTier = (order.plan_tier as PlanTier) || "solo";
      if (PLAN_RANK[targetTier] > PLAN_RANK[currentTier]) {
        await supabase
          .from("organizations")
          .update({ plan_tier: targetTier })
          .eq("id", org.id);
      }

      if (targetTier === "teams") {
        await supabase.from("team_cards").insert(
          generatedCodes.map((code) => ({
            org_id: org.id,
            tag_code: code,
            status: "unassigned" as const,
            expo_mode_default: false,
          }))
        );
      } else {
        const { data: existingStore } = await supabase
          .from("stores")
          .select("id")
          .eq("org_id", org.id)
          .limit(1)
          .maybeSingle();

        let storeId = existingStore?.id ?? null;
        if (!storeId) {
          const { data: createdStore } = await supabase
            .from("stores")
            .insert({ org_id: org.id, name: "Principal NFC", city: "México" })
            .select("id")
            .single();
          storeId = createdStore?.id ?? null;
        }

        if (storeId) {
          const firstItem = items[0];
          const idDomain = process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx";
          const { data: insertedTags } = await supabase
            .from("nfc_tags")
            .insert(
              generatedCodes.map((code) => ({
                tag_code: code,
                org_id: org.id,
                store_id: storeId!,
                staff_name: firstItem?.printedName || order.customer_name,
                flow_mode: "direct_redirect" as const,
                destination_url: `https://${idDomain}/u/${org.slug}?src=nfc`,
                device_type: firstItem?.deviceType || "card",
                card_finish: firstItem?.cardFinish || "matte_black",
                is_active: true,
              }))
            )
            .select("id, tag_code");
          if (insertedTags) {
            linkedTagIdsByCode = new Map(
              insertedTags.map((t) => [t.tag_code, t.id])
            );
          }
        }
      }
    }
  }

  // Register every issued physical card in factory inventory with its 6-char activation PIN
  const firstItem = items[0];
  const factoryPlanTier: "solo" | "teams" | "omni" =
    order.plan_tier === "teams" || order.plan_tier === "omni"
      ? order.plan_tier
      : "solo";
  await supabase.from("nfc_factory_inventory").insert(
    generatedCodes.map((code) => ({
      tag_code: code,
      activation_pin: generateActivationPin(),
      batch_label: order.order_number,
      device_type: firstItem?.deviceType || "card",
      card_finish: firstItem?.cardFinish || "matte_black",
      plan_tier: factoryPlanTier,
      status: claimedOrgId ? ("claimed" as const) : ("unclaimed" as const),
      order_id: order.id,
      claimed_org_id: claimedOrgId,
      claimed_tag_id: linkedTagIdsByCode.get(code) ?? null,
      claimed_at: claimedOrgId ? new Date().toISOString() : null,
      created_by_email: "store-auto@chads.mx",
    }))
  );

  await supabase
    .from("store_orders")
    .update({
      payment_status: "paid",
      fulfillment_status:
        order.fulfillment_status === "pending_payment"
          ? "to_encode"
          : order.fulfillment_status,
      provisioned_tag_codes: generatedCodes,
    })
    .eq("id", order.id);

  return { ok: true, tagCodes: generatedCodes };
}
