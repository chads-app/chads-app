import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { extractClaimCode, normalizePhone } from "@/lib/identity/normalize";
import { upsertIdentityNode } from "@/lib/identity/upsert";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface IncomingWhatsAppMessage {
  from: string;
  text: string;
}

/**
 * Meta WhatsApp Cloud API Webhook Verification (`GET /api/webhooks/whatsapp`)
 */
export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("hub.mode");
  const token = request.nextUrl.searchParams.get("hub.verify_token");
  const challenge = request.nextUrl.searchParams.get("hub.challenge");
  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

function parseIncomingMessages(payload: unknown): IncomingWhatsAppMessage[] {
  const results: IncomingWhatsAppMessage[] = [];
  if (!payload || typeof payload !== "object") return results;

  const root = payload as Record<string, unknown>;

  // 1. Meta WhatsApp Cloud API format
  if (Array.isArray(root.entry)) {
    for (const entry of root.entry) {
      const changes = (entry as Record<string, unknown>)?.changes;
      if (!Array.isArray(changes)) continue;
      for (const change of changes) {
        const value = (change as Record<string, unknown>)?.value as
          | Record<string, unknown>
          | undefined;
        const messages = value?.messages;
        if (!Array.isArray(messages)) continue;
        for (const msg of messages) {
          const rec = msg as Record<string, unknown>;
          const from = typeof rec.from === "string" ? rec.from : "";
          const textBody =
            typeof (rec.text as Record<string, unknown> | undefined)?.body === "string"
              ? ((rec.text as Record<string, unknown>).body as string)
              : "";
          if (from && textBody) {
            results.push({ from, text: textBody });
          }
        }
      }
    }
    return results;
  }

  // 2. Twilio WhatsApp or direct JSON format ({ From/from, Body/text })
  const directFrom =
    typeof root.from === "string"
      ? root.from
      : typeof root.From === "string"
        ? root.From
        : "";
  const directText =
    typeof root.text === "string"
      ? root.text
      : typeof root.Body === "string"
        ? root.Body
        : typeof root.message === "string"
          ? root.message
          : "";

  if (directFrom && directText) {
    results.push({
      from: directFrom.replace(/^whatsapp:/i, ""),
      text: directText,
    });
  }

  return results;
}

/**
 * WhatsApp Bridge Webhook (`POST /api/webhooks/whatsapp`)
 *
 * Extracts the `CHADS-XXXXXX` code sent by the shopper, resolves the exact
 * `tap_events` record, and binds the customer's verified WhatsApp phone number
 * to `chads_pid` in `identity_graph` (`source = "whatsapp_bridge"`).
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawPayload: unknown;

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const formData = await request.formData();
      rawPayload = Object.fromEntries(formData.entries());
    } else {
      rawPayload = await request.json().catch(() => null);
    }

    const messages = parseIncomingMessages(rawPayload);
    if (messages.length === 0) {
      metric("whatsapp.bridge", 1, { outcome: "no_messages" });
      return NextResponse.json({ ok: true, linked: 0 });
    }

    const supabase = getSupabaseAdmin();
    const linkedEvents: Array<{
      claim_code: string;
      tap_id: string;
      chads_pid: string;
      phone: string;
    }> = [];

    for (const msg of messages) {
      const claimCode = extractClaimCode(msg.text);
      const phone = normalizePhone(msg.from);
      if (!claimCode || !phone) continue;

      const { data: tap, error: tapError } = await supabase
        .from("tap_events")
        .select("id, org_id, chads_pid, claim_code")
        .eq("claim_code", claimCode)
        .maybeSingle();

      if (tapError || !tap) continue;

      await upsertIdentityNode({
        orgId: tap.org_id,
        chadsPid: tap.chads_pid,
        phone,
        source: "whatsapp_bridge",
      });

      linkedEvents.push({
        claim_code: claimCode,
        tap_id: tap.id,
        chads_pid: tap.chads_pid,
        phone,
      });
    }

    metric("whatsapp.bridge", 1, {
      outcome: linkedEvents.length > 0 ? "linked" : "unmatched",
    });

    return NextResponse.json({
      ok: true,
      linked: linkedEvents.length,
      matches: linkedEvents,
    });
  } catch (error) {
    console.error("[whatsapp-webhook] Unexpected error:", error);
    metric("whatsapp.bridge", 1, { outcome: "error" });
    return NextResponse.json(
      { error: "Failed to process WhatsApp webhook." },
      { status: 500 }
    );
  } finally {
    metric("whatsapp.bridge.duration_ms", performance.now() - startedAt);
  }
}
