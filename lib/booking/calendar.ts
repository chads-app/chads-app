export type BookingMode = "chads" | "google" | "outlook";

export type BookingLocationType =
  | "google_meet"
  | "microsoft_teams"
  | "zoom"
  | "phone"
  | "in_person";

export interface ProfileBookingConfig {
  mode: BookingMode;
  externalUrl: string;
  title: string;
  durationMin: number;
  locationType: BookingLocationType;
  meetingUrl: string;
  timezone: string;
  /** 0 = Domingo, 1 = Lunes, ..., 6 = Sábado */
  days: number[];
  startHour: number;
  endHour: number;
}

export const DEFAULT_BOOKING_CONFIG: ProfileBookingConfig = {
  mode: "chads",
  externalUrl: "",
  title: "Reunión de 30 min",
  durationMin: 30,
  locationType: "google_meet",
  meetingUrl: "",
  timezone: "America/Mexico_City",
  days: [1, 2, 3, 4, 5],
  startHour: 9,
  endHour: 18,
};

export const LOCATION_LABELS: Record<BookingLocationType, string> = {
  google_meet: "Google Meet",
  microsoft_teams: "Microsoft Teams",
  zoom: "Zoom",
  phone: "Llamada telefónica",
  in_person: "Presencial / Oficina",
};

export function normalizeBookingConfig(raw: unknown): ProfileBookingConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_BOOKING_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const mode: BookingMode =
    obj.mode === "google" || obj.mode === "outlook" || obj.mode === "chads"
      ? obj.mode
      : "chads";

  const validLocations: BookingLocationType[] = [
    "google_meet",
    "microsoft_teams",
    "zoom",
    "phone",
    "in_person",
  ];
  const locationType: BookingLocationType = validLocations.includes(
    obj.locationType as BookingLocationType
  )
    ? (obj.locationType as BookingLocationType)
    : "google_meet";

  const durationNum = Number(obj.durationMin);
  const durationMin = [15, 30, 45, 60].includes(durationNum) ? durationNum : 30;

  const startNum = Math.max(6, Math.min(20, Math.round(Number(obj.startHour) || 9)));
  const endNum = Math.max(
    startNum + 1,
    Math.min(23, Math.round(Number(obj.endHour) || 18))
  );

  const rawDays = Array.isArray(obj.days)
    ? obj.days
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : DEFAULT_BOOKING_CONFIG.days;

  return {
    mode,
    externalUrl:
      typeof obj.externalUrl === "string" ? obj.externalUrl.trim().slice(0, 300) : "",
    title:
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title.trim().slice(0, 80)
        : DEFAULT_BOOKING_CONFIG.title,
    durationMin,
    locationType,
    meetingUrl:
      typeof obj.meetingUrl === "string" ? obj.meetingUrl.trim().slice(0, 300) : "",
    timezone:
      typeof obj.timezone === "string" && obj.timezone.trim()
        ? obj.timezone.trim().slice(0, 60)
        : "America/Mexico_City",
    days: rawDays.length > 0 ? Array.from(new Set(rawDays)).sort() : [1, 2, 3, 4, 5],
    startHour: startNum,
    endHour: endNum,
  };
}

export interface CalendarEventInput {
  title: string;
  description: string;
  location: string;
  startIso: string;
  endIso: string;
}

function formatUtcCompact(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

export function buildGoogleCalendarUrl(ev: CalendarEventInput): string {
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", ev.title);
  url.searchParams.set(
    "dates",
    `${formatUtcCompact(ev.startIso)}/${formatUtcCompact(ev.endIso)}`
  );
  url.searchParams.set("details", ev.description);
  if (ev.location) url.searchParams.set("location", ev.location);
  return url.toString();
}

export function buildOutlookCalendarUrl(
  ev: CalendarEventInput,
  variant: "live" | "office" = "office"
): string {
  const base =
    variant === "live"
      ? "https://outlook.live.com/calendar/0/deeplink/compose"
      : "https://outlook.office.com/calendar/0/deeplink/compose";
  const url = new URL(base);
  url.searchParams.set("path", "/calendar/action/compose");
  url.searchParams.set("rru", "addevent");
  url.searchParams.set("subject", ev.title);
  url.searchParams.set("startdt", new Date(ev.startIso).toISOString());
  url.searchParams.set("enddt", new Date(ev.endIso).toISOString());
  url.searchParams.set("body", ev.description);
  if (ev.location) url.searchParams.set("location", ev.location);
  return url.toString();
}

export function buildIcsContent(ev: CalendarEventInput): string {
  const esc = (s: string) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");

  const uid = `chads-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@chads.mx`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//chads.mx//Agenda Chads//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatUtcCompact(new Date().toISOString())}`,
    `DTSTART:${formatUtcCompact(ev.startIso)}`,
    `DTEND:${formatUtcCompact(ev.endIso)}`,
    `SUMMARY:${esc(ev.title)}`,
    `DESCRIPTION:${esc(ev.description)}`,
    ev.location ? `LOCATION:${esc(ev.location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}

/**
 * Generates available time slots (HH:MM) for a YYYY-MM-DD date in America/Mexico_City (UTC-6),
 * filtering out already booked ranges.
 */
export function generateAvailableSlots(
  dateStr: string,
  config: ProfileBookingConfig,
  bookedRanges: Array<{ start_at: string; end_at: string }>
): Array<{ label: string; startIso: string; endIso: string; available: boolean }> {
  const slots: Array<{
    label: string;
    startIso: string;
    endIso: string;
    available: boolean;
  }> = [];

  const duration = config.durationMin || 30;
  const startMinutes = config.startHour * 60;
  const endMinutes = config.endHour * 60;
  const nowMs = Date.now() + 15 * 60 * 1000; // require >=15m lead time

  const bookedParsed = bookedRanges.map((b) => ({
    start: new Date(b.start_at).getTime(),
    end: new Date(b.end_at).getTime(),
  }));

  for (let m = startMinutes; m + duration <= endMinutes; m += duration) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    const label = `${hh}:${mm}`;

    // Mexico Central Standard Time is UTC-06:00 year-round
    const startDate = new Date(`${dateStr}T${label}:00-06:00`);
    const endDate = new Date(startDate.getTime() + duration * 60 * 1000);
    const sMs = startDate.getTime();
    const eMs = endDate.getTime();

    const isPast = sMs < nowMs;
    const isBooked = bookedParsed.some((b) => sMs < b.end && eMs > b.start);

    slots.push({
      label,
      startIso: startDate.toISOString(),
      endIso: endDate.toISOString(),
      available: !isPast && !isBooked,
    });
  }

  return slots;
}
