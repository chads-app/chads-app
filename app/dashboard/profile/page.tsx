import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/lib/dashboard/org-context";
import { hasPlanFeature } from "@/lib/plans/entitlements";
import type { DigitalProfileRow, ProfileBookingRow } from "@/lib/types/database";
import { ProfileEditorClient } from "./profile-editor-client";

export const dynamic = "force-dynamic";

export default async function DashboardProfilePage() {
  const ctx = await requireOrgContext("/dashboard/profile");

  let profile: DigitalProfileRow | null = null;
  let bookings: ProfileBookingRow[] = [];

  if (ctx.mode === "live") {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("digital_profiles")
      .select("*")
      .eq("org_id", ctx.org.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    profile = data;

    if (profile?.id) {
      const { data: bookingRows } = await supabase
        .from("profile_bookings")
        .select("*")
        .eq("profile_id", profile.id)
        .order("start_at", { ascending: false })
        .limit(30);
      bookings = bookingRows ?? [];
    }
  }

  return (
    <ProfileEditorClient
      org={ctx.org}
      userEmail={ctx.userEmail}
      mode={ctx.mode}
      idDomain={ctx.idDomain}
      canUseLeadCapture={hasPlanFeature(ctx.org.planTier, "miniCrm")}
      initialProfile={profile}
      initialBookings={bookings}
    />
  );
}
