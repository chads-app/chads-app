"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Video,
  X,
} from "lucide-react";
import {
  LOCATION_LABELS,
  buildGoogleCalendarUrl,
  buildIcsContent,
  buildOutlookCalendarUrl,
  generateAvailableSlots,
  type ProfileBookingConfig,
} from "@/lib/booking/calendar";

interface ProfileBookingModalProps {
  open: boolean;
  onClose: () => void;
  handle: string;
  isDemo: boolean;
  hostName: string;
  companyName: string | null;
  hostWhatsapp: string | null;
  accentColor: string;
  config: ProfileBookingConfig;
}

interface SlotItem {
  label: string;
  startIso: string;
  endIso: string;
  available: boolean;
}

interface DateOption {
  dateStr: string;
  dayShort: string;
  dayNum: string;
  monthShort: string;
}

const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTH_SHORT = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

function buildUpcomingDates(allowedDays: number[], count = 12): DateOption[] {
  const daysSet = new Set(allowedDays.length > 0 ? allowedDays : [1, 2, 3, 4, 5]);
  const list: DateOption[] = [];
  const cursor = new Date();

  for (let i = 0; i < 30 && list.length < count; i += 1) {
    const d = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + i);
    if (daysSet.has(d.getDay())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      list.push({
        dateStr: `${y}-${m}-${day}`,
        dayShort: WEEKDAY_SHORT[d.getDay()],
        dayNum: day,
        monthShort: MONTH_SHORT[d.getMonth()],
      });
    }
  }
  return list;
}

export function ProfileBookingModal({
  open,
  onClose,
  handle,
  isDemo,
  hostName,
  companyName,
  hostWhatsapp,
  accentColor,
  config,
}: ProfileBookingModalProps) {
  const upcomingDates = useMemo(
    () => buildUpcomingDates(config.days, 12),
    [config.days]
  );

  const [step, setStep] = useState<"slot" | "details" | "confirmed">("slot");
  const [selectedDate, setSelectedDate] = useState<string>(
    upcomingDates[0]?.dateStr ?? ""
  );
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);

  // Guest details
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCompany, setGuestCompany] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Confirmed links
  const [calendarLinks, setCalendarLinks] = useState<{
    google: string;
    outlookOffice: string;
    outlookLive: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!selectedDate && upcomingDates[0]) {
      setSelectedDate(upcomingDates[0].dateStr);
    }
  }, [open, selectedDate, upcomingDates]);

  useEffect(() => {
    if (!open || !selectedDate) return;
    let active = true;

    if (isDemo) {
      setSlots(generateAvailableSlots(selectedDate, config, []));
      return;
    }

    setLoadingSlots(true);
    setSelectedSlot(null);
    fetch(
      `/api/profiles/${encodeURIComponent(handle)}/bookings?date=${encodeURIComponent(selectedDate)}`
    )
      .then((res) => res.json())
      .then((data: { ok?: boolean; slots?: SlotItem[] }) => {
        if (!active) return;
        if (data?.ok && Array.isArray(data.slots)) {
          setSlots(data.slots);
        } else {
          setSlots(generateAvailableSlots(selectedDate, config, []));
        }
      })
      .catch(() => {
        if (active) {
          setSlots(generateAvailableSlots(selectedDate, config, []));
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [open, selectedDate, handle, isDemo, config]);

  if (!open) return null;

  const locationLabel =
    LOCATION_LABELS[config.locationType] ?? "Videollamada";

  function handleDownloadIcs() {
    if (!selectedSlot) return;
    const content = buildIcsContent({
      title: `${config.title} · ${hostName}`,
      description: `Reunión agendada en chads.mx con ${hostName}${companyName ? ` (${companyName})` : ""}.${notes ? ` Notas: ${notes}` : ""}`,
      location: config.meetingUrl || locationLabel,
      startIso: selectedSlot.startIso,
      endIso: selectedSlot.endIso,
    });
    const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `reunion-${handle}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleConfirm(event: FormEvent) {
    event.preventDefault();
    if (!selectedSlot) return;
    setError(null);

    if (isDemo) {
      const calInput = {
        title: `${config.title} · ${hostName} & ${guestName}`,
        description: `Reunión agendada con ${hostName}${companyName ? ` (${companyName})` : ""}.`,
        location: config.meetingUrl || locationLabel,
        startIso: selectedSlot.startIso,
        endIso: selectedSlot.endIso,
      };
      setCalendarLinks({
        google: buildGoogleCalendarUrl(calInput),
        outlookOffice: buildOutlookCalendarUrl(calInput, "office"),
        outlookLive: buildOutlookCalendarUrl(calInput, "live"),
      });
      setStep("confirmed");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/profiles/${encodeURIComponent(handle)}/bookings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guestName: guestName.trim(),
            guestEmail: guestEmail.trim(),
            guestPhone: guestPhone.trim() || undefined,
            guestCompany: guestCompany.trim() || undefined,
            notes: notes.trim() || undefined,
            startIso: selectedSlot.startIso,
          }),
        }
      );

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        calendarLinks?: {
          google: string;
          outlookOffice: string;
          outlookLive: string;
        };
      } | null;

      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "No se pudo agendar la reunión.");
        return;
      }

      setCalendarLinks(data.calendarLinks ?? null);
      setStep("confirmed");
    } catch {
      setError("Error de conexión al confirmar tu cita.");
    } finally {
      setSubmitting(false);
    }
  }

  const formattedSelected = selectedSlot
    ? new Intl.DateTimeFormat("es-MX", {
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Mexico_City",
      }).format(new Date(selectedSlot.startIso))
    : "";

  const waDigits = (hostWhatsapp ?? "").replace(/\D/g, "");
  const waConfirmHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `Hola ${hostName}, acabo de agendar "${config.title}" contigo para el ${formattedSelected} desde tu tarjeta Chads.`
      )}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4 font-lato"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white text-[#111111] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: accentColor }}
            >
              <Calendar className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-[15px] font-black text-[#111111]">
                {config.title}
              </h2>
              <p className="text-[11.5px] text-slate-500">
                {hostName}
                {companyName ? ` · ${companyName}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111111]"
            aria-label="Cerrar agenda"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {/* Meeting Meta Pills */}
          <div className="mb-4 flex flex-wrap items-center gap-2 text-[11.5px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
              <Clock className="h-3.5 w-3.5 text-[#FF5500]" />
              {config.durationMin} min
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1">
              <Video className="h-3.5 w-3.5 text-[#FF5500]" />
              {locationLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-500">
              Hora del Centro (CDMX)
            </span>
          </div>

          {/* STEP 1: SELECT DATE & TIME */}
          {step === "slot" ? (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-[12px] font-black text-[#111111]">
                  1. Elige un día disponible
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {upcomingDates.map((d) => {
                    const active = selectedDate === d.dateStr;
                    return (
                      <button
                        key={d.dateStr}
                        type="button"
                        onClick={() => setSelectedDate(d.dateStr)}
                        className={`flex min-w-[62px] shrink-0 flex-col items-center rounded-2xl border px-2.5 py-2 transition-all ${
                          active
                            ? "border-[#111111] bg-[#111111] text-white shadow-sm"
                            : "border-slate-200 bg-white text-[#111111] hover:border-slate-400"
                        }`}
                      >
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            active ? "text-zinc-300" : "text-slate-400"
                          }`}
                        >
                          {d.dayShort}
                        </span>
                        <span className="text-[17px] font-black leading-tight">
                          {d.dayNum}
                        </span>
                        <span
                          className={`text-[10px] ${
                            active ? "text-zinc-300" : "text-slate-400"
                          }`}
                        >
                          {d.monthShort}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 text-[12px] font-black text-[#111111]">
                  2. Selecciona un horario
                </p>
                {loadingSlots ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-100 bg-[#F8FAFC] py-8 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-[#FF5500]" />
                    Consultando horarios disponibles...
                  </div>
                ) : slots.filter((s) => s.available).length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 text-center text-xs text-slate-500">
                    No quedan horarios libres este día. Elige otro día arriba.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots
                      .filter((s) => s.available)
                      .map((slot) => {
                        const isPicked = selectedSlot?.startIso === slot.startIso;
                        return (
                          <button
                            key={slot.startIso}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`rounded-xl border px-3 py-2 text-center text-[13px] font-bold transition-all ${
                              isPicked
                                ? "border-transparent text-white shadow-sm"
                                : "border-slate-200 bg-white text-[#111111] hover:border-[#111111]"
                            }`}
                            style={
                              isPicked
                                ? { backgroundColor: accentColor }
                                : undefined
                            }
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!selectedSlot}
                onClick={() => setStep("details")}
                className="w-full rounded-2xl py-3 text-[14px] font-black text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-40"
                style={{ backgroundColor: accentColor }}
              >
                {selectedSlot
                  ? `Continuar con las ${selectedSlot.label}`
                  : "Elige un horario para continuar"}
              </button>
            </div>
          ) : null}

          {/* STEP 2: GUEST DETAILS */}
          {step === "details" ? (
            <form onSubmit={handleConfirm} className="space-y-3.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
                <span className="font-bold capitalize text-[#111111]">
                  {formattedSelected}
                </span>
                <button
                  type="button"
                  onClick={() => setStep("slot")}
                  className="inline-flex items-center gap-1 font-bold text-[#FF5500] hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Cambiar
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11.5px] font-bold text-slate-600">
                    Tu nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Nombre completo"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[13.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] font-bold text-slate-600">
                    Tu correo *
                  </label>
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="tu@empresa.mx"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[13.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11.5px] font-bold text-slate-600">
                    WhatsApp / Teléfono
                  </label>
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+52 81 1234 5678"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[13.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] font-bold text-slate-600">
                    Empresa
                  </label>
                  <input
                    type="text"
                    value={guestCompany}
                    onChange={(e) => setGuestCompany(e.target.value)}
                    placeholder="Nombre de tu empresa"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[13.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] font-bold text-slate-600">
                  ¿Qué te gustaría revisar en la reunión?
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Cuéntanos brevemente..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[13.5px] text-[#111111] outline-none focus:border-[#FF5500] focus:bg-white"
                />
              </div>

              {error ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-[14px] font-black text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                style={{ backgroundColor: accentColor }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Confirmando cita...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmar reunión
                  </>
                )}
              </button>
            </form>
          ) : null}

          {/* STEP 3: CONFIRMED + GOOGLE CALENDAR / OUTLOOK / ICS */}
          {step === "confirmed" ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-[18px] font-black text-[#111111]">
                  ¡Tu reunión quedó confirmada!
                </h3>
                <p className="mt-1 text-[13px] capitalize text-slate-600">
                  {formattedSelected} ({config.durationMin} min · {locationLabel})
                </p>
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-left">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Agrégala a tu calendario en 1 clic
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {calendarLinks?.google ? (
                    <a
                      href={calendarLinks.google}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#111111] transition-colors hover:border-[#FF5500]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#4285F4]" />
                      <span>Google Calendar</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </a>
                  ) : null}

                  {calendarLinks?.outlookOffice ? (
                    <a
                      href={calendarLinks.outlookOffice}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-[#111111] transition-colors hover:border-[#FF5500]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#0078D4]" />
                      <span>Outlook / Microsoft</span>
                      <ExternalLink className="h-3 w-3 text-slate-400" />
                    </a>
                  ) : null}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleDownloadIcs}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Descargar .ics (Apple/Outlook)</span>
                  </button>

                  {waConfirmHref ? (
                    <a
                      href={waConfirmHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-bold text-white hover:bg-[#1FB858]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Avisar por WhatsApp</span>
                    </a>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep("slot");
                  setSelectedSlot(null);
                  onClose();
                }}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Cerrar
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
