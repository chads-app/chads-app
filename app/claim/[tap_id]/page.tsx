import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isValidUuid } from "@/lib/nfc/crypto";
import {
  buildMerchantDestinationUrl,
  buildWhatsAppBridgeUrl,
} from "@/lib/nfc/redirect";
import { ClaimClient, type ClaimPageData } from "./claim-client";

export const dynamic = "force-dynamic";

interface ClaimPageProps {
  params: Promise<{ tap_id: string }>;
  searchParams: Promise<{ channel?: string }>;
}

function buildDemoClaimData(channel?: string): ClaimPageData {
  const demoPid = "11111111-1111-4111-8111-111111111111";
  const claimCode = "CHADS-9K4M2X";
  return {
    isDemo: true,
    tapId: "demo",
    chadsPid: demoPid,
    brandName: "Chads Demo Brand",
    brandColor: "#FF5500",
    brandLogoUrl: null,
    storeName: "Sucursal Roma Norte",
    storeCity: "CDMX",
    tagCode: "CHD-1001",
    staffName: "Sofía R.",
    flowMode: channel === "form" ? "incentive_form" : "incentive_whatsapp",
    isVerifiedTap: true,
    incentiveTitle: "10% OFF en tu próxima compra online",
    incentiveCode: "TIENDA10",
    claimCode,
    destinationUrl: buildMerchantDestinationUrl({
      destinationUrl: "https://tienda.ejemplo.mx",
      storeId: "demo-store-roma",
      tagCode: "CHD-1001",
      chadsPid: demoPid,
    }),
    whatsappBridgeUrl: buildWhatsAppBridgeUrl({
      whatsappNumber: "+525512345678",
      claimCode,
    }),
  };
}

export default async function ClaimPage({ params, searchParams }: ClaimPageProps) {
  const [{ tap_id: tapId }, query] = await Promise.all([params, searchParams]);

  if (tapId === "demo") {
    return <ClaimClient data={buildDemoClaimData(query.channel)} />;
  }

  if (!isValidUuid(tapId)) {
    notFound();
  }

  const supabase = getSupabaseAdmin();

  const { data: tap, error: tapError } = await supabase
    .from("tap_events")
    .select("id, tag_id, org_id, store_id, chads_pid, claim_code, is_verified_tap")
    .eq("id", tapId)
    .maybeSingle();

  if (tapError || !tap) {
    notFound();
  }

  const [tagRes, storeRes, orgRes] = await Promise.all([
    supabase
      .from("nfc_tags")
      .select(
        "tag_code, staff_name, flow_mode, destination_url, whatsapp_number, incentive_title, incentive_code"
      )
      .eq("id", tap.tag_id)
      .single(),
    supabase
      .from("stores")
      .select("name, city")
      .eq("id", tap.store_id)
      .single(),
    supabase
      .from("organizations")
      .select("name, brand_color, brand_logo_url")
      .eq("id", tap.org_id)
      .single(),
  ]);

  if (!tagRes.data || !storeRes.data || !orgRes.data) {
    notFound();
  }

  const tag = tagRes.data;
  const store = storeRes.data;
  const org = orgRes.data;

  const destinationUrl = buildMerchantDestinationUrl({
    destinationUrl: tag.destination_url,
    storeId: tap.store_id,
    tagCode: tag.tag_code,
    chadsPid: tap.chads_pid,
  });

  const whatsappBridgeUrl =
    tag.whatsapp_number && tap.claim_code
      ? buildWhatsAppBridgeUrl({
          whatsappNumber: tag.whatsapp_number,
          claimCode: tap.claim_code,
        })
      : null;

  const effectiveMode =
    query.channel === "whatsapp" ? "incentive_whatsapp" : tag.flow_mode;

  const pageData: ClaimPageData = {
    isDemo: false,
    tapId: tap.id,
    chadsPid: tap.chads_pid,
    brandName: org.name,
    brandColor: org.brand_color ?? "#FF5500",
    brandLogoUrl: org.brand_logo_url ?? null,
    storeName: store.name,
    storeCity: store.city,
    tagCode: tag.tag_code,
    staffName: tag.staff_name,
    flowMode: effectiveMode,
    isVerifiedTap: tap.is_verified_tap,
    incentiveTitle:
      tag.incentive_title ?? "Beneficio exclusivo por tu visita en tienda",
    incentiveCode: tag.incentive_code ?? "CHADS10",
    claimCode: tap.claim_code,
    destinationUrl,
    whatsappBridgeUrl,
  };

  return <ClaimClient data={pageData} />;
}
