import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { sanitizeCell } from "@/lib/security/sanitize";
import {
  LOCATION_LABELS,
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  generateAvailableSlots,
  normalizeBookingConfig,
} from "@/lib/booking/calendar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ handle: string }>;
}

interface CreateBookingBody {
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  guestCompany?: string;
  notes?: string;
  startIso?: string;
}

/**
 * GET /api/profiles/[handle]/bookings?date=YYYY-MM-DD
 * Returns available slots for a given date without leaking private guest info.
 */
export async function GET(request: NextRequest, context: RouteParams) {
  try {
    const { handle } = await context.params;
    const cleanHandle = handle.trim().toLowerCase();
    const dateParam = request.nextUrl.searchParams.get("date") ?? "";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json(
        { error: "Parámetro date (YYYY-MM-DD) es requerido." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: profile } = await admin
      .from("digital_profiles")
      .select("id, display_name, booking_enabled, booking_config, is_public")
      .eq("handle", cleanHandle)
      .eq("is_public", true)
      .maybeSingle();

    if (!profile || !profile.booking_enabled) {
      return NextResponse.json(
        { error: "Agenda no disponible para este perfil." },
        { status: 404 }
      );
    }

    const config = normalizeBookingConfig(profile.booking_config);
    const dayStart = new Date(`${dateParam}T00:00:00-06:00`).toISOString();
    const dayEnd = new Date(`${dateParam}T23:59:59-06:00`).toISOString();

    const { data: booked } = await admin
      .from("profile_bookings")
      .select("start_at, end_at")
      .eq("profile_id", profile.id)
      .eq("status", "confirmed")
      .gte("start_at", dayStart)
      .lte("start_at", dayEnd);

    const slots = generateAvailableSlots(dateParam, config, booked ?? []);

    return NextResponse.json({
      ok: true,
      date: dateParam,
      config,
      slots,
    });
  } catch (error) {
    console.error("[api/profiles/[handle]/bookings GET] Error:", error);
    return NextResponse.json(
      { error: "No pudimos consultar la disponibilidad." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/profiles/[handle]/bookings
 * Books a slot in the native Chads Calendly-style scheduler, prevents double-booking,
 * creates a CRM lead automatically, and returns ready-to-use Google & Outlook calendar links.
 */
export async function POST(request: NextRequest, context: RouteParams) {
  try {
    const { handle } = await context.params;
    const cleanHandle = handle.trim().toLowerCase();
    const body = (await request.json().catch(() => null)) as CreateBookingBody | null;

    if (!body) {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }

    const guestName = sanitizeCell(body.guestName, 100);
    const guestEmail = sanitizeCell(body.guestEmail, 140).toLowerCase();
    const guestPhone = sanitizeCell(body.guestPhone, 30) || null;
    const guestCompany = sanitizeCell(body.guestCompany, 100) || null;
    const notes = sanitizeCell(body.notes, 320) || null;
    const startIso = body.startIso ?? "";

    if (guestName.length < 2 || !guestEmail.includes("@")) {
      return NextResponse.json(
        { error: "Ingresa tu nombre y un correo electrónico válido." },
        { status: 400 }
      );
    }

    const startDate = new Date(startIso);
    if (Number.isNaN(startDate.getTime()) || startDate.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Selecciona una fecha y horario futuros válidos." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: profile } = await admin
      .from("digital_profiles")
      .select(
        "id, org_id, display_name, company_name, email, whatsapp, booking_enabled, booking_config, is_public"
      )
      .eq("handle", cleanHandle)
      .eq("is_public", true)
      .maybeSingle();

    if (!profile || !profile.booking_enabled) {
      return NextResponse.json(
        { error: "La agenda de citas no está activa para este perfil." },
        { status: 404 }
      );
    }

    const config = normalizeBookingConfig(profile.booking_config);
    const endDate = new Date(
      startDate.getTime() + config.durationMin * 60 * 1000
    );

    // Double-booking prevention check
    const { data: conflict } = await admin
      .from("profile_bookings")
      .select("id")
      .eq("profile_id", profile.id)
      .eq("status", "confirmed")
      .lt("start_at", endDate.toISOString())
      .gt("end_at", startDate.toISOString())
      .limit(1)
      .maybeSingle();

    if (conflict) {
      return NextResponse.json(
        { error: "Ese horario acaba de ser reservado. Por favor elige otro." },
        { status: 409 }
      );
    }

    const fullTitle = `${config.title} · ${profile.display_name} & ${guestName}`;
    const locationText =
      config.meetingUrl ||
      LOCATION_LABELS[config.locationType] ||
      "Videollamada";

    const { data: booking, error } = await admin
      .from("profile_bookings")
      .insert({
        org_id: profile.org_id,
        profile_id: profile.id,
        guest_name: guestName,
        guest_email: guestEmail,
        guest_phone: guestPhone,
        guest_company: guestCompany,
        notes,
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
        duration_min: config.durationMin,
        timezone: config.timezone,
        meeting_title: fullTitle,
        location_type: config.locationType,
        meeting_url: config.meetingUrl || null,
        calendar_provider: config.mode,
        status: "confirmed",
      })
      .select("*")
      .single();

    if (error || !booking) {
      console.error("[api/profiles/[handle]/bookings POST] Error:", error?.message);
      return NextResponse.json(
        { error: "No pudimos confirmar tu cita. Intenta nuevamente." },
        { status: 500 }
      );
    }

    // Automatically log guest as a high-intent CRM lead!
    const formattedDate = new Intl.DateTimeFormat("es-MX", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Mexico_City",
    }).format(startDate);

    await admin.from("crm_leads").insert({
      org_id: profile.org_id,
      profile_id: profile.id,
      full_name: guestName,
      email: guestEmail,
      phone: guestPhone,
      company: guestCompany,
      interest: config.title,
      active_event_name: "Agenda Chads",
      notes: `Cita agendada para ${formattedDate} (${config.durationMin} min · ${locationText}).${notes ? ` Nota: ${notes}` : ""}`,
      stage: "followup",
      source: "digital_card",
      next_followup_at: startDate.toISOString(),
      tags: ["Cita agendada", "Calendario"],
    });

    const calDetails = [
      `Reunión agendada desde el perfil digital de ${profile.display_name}${profile.company_name ? ` (${profile.company_name})` : ""} en chads.mx.`,
      `Invitado: ${guestName} (${guestEmail})${guestPhone ? ` · Tel: ${guestPhone}` : ""}`,
      notes ? `Notas: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const calInput = {
      title: fullTitle,
      description: calDetails,
      location: locationText,
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
    };

    return NextResponse.json(
      {
        ok: true,
        booking,
        calendarLinks: {
          google: buildGoogleCalendarUrl(calInput),
          outlookOffice: buildOutlookCalendarUrl(calInput, "office"),
          outlookLive: buildOutlookCalendarUrl(calInput, "live"),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[api/profiles/[handle]/bookings POST] Unexpected:", error);
    return NextResponse.json(
      { error: "Error interno al agendar la cita." },
      { status: 500 }
    );
  }
}
