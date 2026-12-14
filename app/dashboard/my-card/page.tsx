import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { hasPlanFeature } from "@/lib/plans/entitlements";
import type { NfcCardFinish, NfcDeviceType } from "@/lib/types/database";
import {
  MyCardClient,
  type SoloCardData,
  type SoloDailyBucket,
  type SoloTapLogItem,
} from "./my-card-client";

export const dynamic = "force-dynamic";

const DAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function buildSevenDayBuckets(timestamps: string[]): {
  buckets: SoloDailyBucket[];
  tapsToday: number;
  tapsLast7d: number;
} {
  const now = new Date();
  const buckets: SoloDailyBucket[] = [];
  const indexByKey = new Map<string, number>();

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = d.toISOString().slice(0, 10);
    indexByKey.set(key, buckets.length);
    buckets.push({
      dateKey: key,
      label: offset === 0 ? "Hoy" : DAY_LABELS[d.getDay()],
      count: 0,
    });
  }

  let tapsLast7d = 0;
  for (const ts of timestamps) {
    const key = ts.slice(0, 10);
    const idx = indexByKey.get(key);
    if (idx !== undefined) {
      buckets[idx].count += 1;
      tapsLast7d += 1;
    }
  }

  const tapsToday = buckets[buckets.length - 1]?.count ?? 0;
  return { buckets, tapsToday, tapsLast7d };
}

export default async function MyCardPage() {
  const ctx = await requireOrgContext("/dashboard/my-card");
  const unlocked = hasPlanFeature(ctx.org.planTier, "soloNfcCard");

  let profileHandle = ctx.org.slug;
  let profileId: string | null = null;
  let profileWhatsapp: string | null = null;
  let card: SoloCardData | null = null;
  let recentTaps: SoloTapLogItem[] = [];
  let dailyBuckets: SoloDailyBucket[] = buildSevenDayBuckets([]).buckets;
  let tapsToday = 0;
  let tapsLast7d = 0;

  if (ctx.mode === "live") {
    const supabase = await createSupabaseServerClient();
    const [profileRes, tagRes] = await Promise.all([
      supabase
        .from("digital_profiles")
        .select("id, handle, display_name, whatsapp, phone, nfc_tag_id")
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("nfc_tags")
        .select(
          "id, tag_code, staff_name, destination_url, device_type, card_finish, is_active"
        )
        .eq("org_id", ctx.org.id)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
    ]);

    if (profileRes.data) {
      profileHandle = profileRes.data.handle;
      profileId = profileRes.data.id;
      profileWhatsapp =
        profileRes.data.whatsapp ?? profileRes.data.phone ?? null;
    }

    if (tagRes.data) {
      const sevenDaysAgo = new Date(
        Date.now() - 7 * 24 * 60 * 60 * 1000
      ).toISOString();

      const [totalRes, recentRes, weekRes] = await Promise.all([
        supabase
          .from("tap_events")
          .select("id", { count: "exact", head: true })
          .eq("tag_id", tagRes.data.id),
        supabase
          .from("tap_events")
          .select("id, device_os, is_verified_tap, created_at")
          .eq("tag_id", tagRes.data.id)
          .order("created_at", { ascending: false })
          .limit(15),
        supabase
          .from("tap_events")
          .select("created_at")
          .eq("tag_id", tagRes.data.id)
          .gte("created_at", sevenDaysAgo),
      ]);

      const deviceType: NfcDeviceType =
        tagRes.data.device_type === "keychain" ||
        tagRes.data.device_type === "sticker"
          ? tagRes.data.device_type
          : "card";

      const cardFinish: NfcCardFinish =
        tagRes.data.card_finish === "chads_orange" ||
        tagRes.data.card_finish === "frost_white"
          ? tagRes.data.card_finish
          : "matte_black";

      card = {
        tagId: tagRes.data.id,
        tagCode: tagRes.data.tag_code,
        labelName: tagRes.data.staff_name ?? ctx.org.name,
        destinationUrl: tagRes.data.destination_url,
        deviceType,
        cardFinish,
        isActive: tagRes.data.is_active,
        tapsCount: totalRes.count ?? 0,
      };

      recentTaps = (recentRes.data ?? []).map((row) => ({
        id: row.id,
        deviceOs: row.device_os,
        isVerified: row.is_verified_tap,
        createdAt: row.created_at,
      }));

      const weekStats = buildSevenDayBuckets(
        (weekRes.data ?? []).map((r) => r.created_at)
      );
      dailyBuckets = weekStats.buckets;
      tapsToday = weekStats.tapsToday;
      tapsLast7d = weekStats.tapsLast7d;
    }
  } else {
    profileHandle = "demo";
    profileWhatsapp = "+525512345678";
    card = {
      tagId: "demo-solo-tag",
      tagCode: "SOLO-7A2F1C",
      labelName: "Sofía Ramírez",
      destinationUrl: `https://${ctx.idDomain}/u/demo?src=nfc`,
      deviceType: "card",
      cardFinish: "matte_black",
      isActive: true,
      tapsCount: 48,
    };

    const now = Date.now();
    recentTaps = [
      {
        id: "demo-tap-1",
        deviceOs: "ios",
        isVerified: true,
        createdAt: new Date(now - 1000 * 60 * 18).toISOString(),
      },
      {
        id: "demo-tap-2",
        deviceOs: "android",
        isVerified: true,
        createdAt: new Date(now - 1000 * 60 * 95).toISOString(),
      },
      {
        id: "demo-tap-3",
        deviceOs: "ios",
        isVerified: false,
        createdAt: new Date(now - 1000 * 60 * 60 * 5).toISOString(),
      },
      {
        id: "demo-tap-4",
        deviceOs: "android",
        isVerified: true,
        createdAt: new Date(now - 1000 * 60 * 60 * 26).toISOString(),
      },
    ];

    const demoCounts = [3, 5, 2, 7, 4, 6, 3];
    dailyBuckets = buildSevenDayBuckets([]).buckets.map((b, i) => ({
      ...b,
      count: demoCounts[i] ?? 0,
    }));
    tapsToday = demoCounts[demoCounts.length - 1];
    tapsLast7d = demoCounts.reduce((acc, n) => acc + n, 0);
  }

  return (
    <MyCardClient
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
      idDomain={ctx.idDomain}
      unlocked={unlocked}
      profileId={profileId}
      profileHandle={profileHandle}
      profileWhatsapp={profileWhatsapp}
      initialCard={card}
      recentTaps={recentTaps}
      dailyBuckets={dailyBuckets}
      tapsToday={tapsToday}
      tapsLast7d={tapsLast7d}
    />
  );
}
