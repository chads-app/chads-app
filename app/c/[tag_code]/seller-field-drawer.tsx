"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Camera,
  CheckCircle2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Sparkles,
  X,
} from "lucide-react";
import { formatMexicoWhatsApp } from "@/lib/security/sanitize";

interface SellerFieldDrawerProps {
  tagCode: string;
  sellerName: string;
  publicUrl: string;
  initialEventName: string | null;
  isDemo: boolean;
  onEventChange: (eventName: string | null) => void;
  onClose: () => void;
}

interface ScannedLeadDraft {
  nombre: string;
  empresa: string;
  puesto: string;
  whatsapp: string;
  email: string;
}

/**
 * Compresses paper business card photos client-side via <canvas>
 * (max 1200px wide, JPEG 0.75, target < 180 KB).
 */
async function compressCardPhoto(file: File): Promise<{
  base64: string;
  dataUrl: string;
  kb: number;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = objectUrl;
    });

    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas no disponible");
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.75;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > 240_000 && quality > 0.4) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }

    const base64 = dataUrl.split(",")[1] ?? "";
    const kb = Math.round((base64.length * 3) / 4 / 1024);
    return { base64, dataUrl, kb };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SellerFieldDrawer({
  tagCode,
  sellerName,
  publicUrl,
  initialEventName,
  isDemo,
  onEventChange,
  onClose,
}: SellerFieldDrawerProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  // Tool A: GPS Event Check-in
  const [activeEvent, setActiveEvent] = useState<string | null>(
    initialEventName
  );
  const [eventInput, setEventInput] = useState(initialEventName ?? "");
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
    accuracyM: number;
  } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [savingCheckin, setSavingCheckin] = useState(false);
  const [checkinMsg, setCheckinMsg] = useState<string | null>(null);

  // Tool B: Paper Business Card OCR Scanner
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [previewThumb, setPreviewThumb] = useState<string | null>(null);
  const [scanMeta, setScanMeta] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScannedLeadDraft | null>(null);
  const [savingLead, setSavingLead] = useState(false);
  const [savedWaUrl, setSavedWaUrl] = useState<string | null>(null);

  async function handlePinSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPinError(null);
    const clean = pinInput.trim();
    if (clean.length < 4 || clean.length > 16) {
      setPinError("Ingresa un PIN de 4 a 16 caracteres.");
      return;
    }

    if (isDemo) {
      setUnlocked(true);
      setPinInput("");
      return;
    }

    setVerifyingPin(true);
    try {
      const res = await fetch("/api/team/seller/pin-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tagCode, pin: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        activeEventName?: string | null;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setPinError(data.error ?? "PIN inválido.");
        return;
      }
      setUnlocked(true);
      setPinInput("");
      if (data.activeEventName) {
        setActiveEvent(data.activeEventName);
        setEventInput(data.activeEventName);
        onEventChange(data.activeEventName);
      }
    } catch {
      setPinError("Error de red al verificar el PIN.");
    } finally {
      setVerifyingPin(false);
    }
  }

  async function handleLockPanel() {
    if (!isDemo) {
      await fetch("/api/team/seller/pin-verify", { method: "DELETE" }).catch(
        () => {}
      );
    }
    setUnlocked(false);
    setPinInput("");
  }

  function handleDetectGps() {
    if (!("geolocation" in navigator)) {
      setGpsStatus("Tu navegador no soporta geolocalización.");
      return;
    }
    setGpsStatus("Detectando ubicación GPS...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        const accuracyM = Math.round(pos.coords.accuracy);
        setGpsCoords({ lat, lng, accuracyM });
        setGpsStatus(`GPS listo: ${lat}, ${lng} (±${accuracyM} m)`);
      },
      () => {
        setGpsStatus(
          "No se pudo leer tu ubicación. Puedes guardar el nombre del evento sin GPS."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function handleCheckinSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckinMsg(null);
    const cleanEvent = eventInput.trim();
    if (cleanEvent.length < 2) {
      setCheckinMsg("Escribe el nombre del evento o sede.");
      return;
    }

    if (isDemo) {
      setActiveEvent(cleanEvent);
      onEventChange(cleanEvent);
      setCheckinMsg(`Evento activo guardado (demo): ${cleanEvent}`);
      return;
    }

    setSavingCheckin(true);
    try {
      const res = await fetch("/api/team/seller/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tagCode,
          eventName: cleanEvent,
          lat: gpsCoords?.lat ?? null,
          lng: gpsCoords?.lng ?? null,
          accuracyM: gpsCoords?.accuracyM ?? null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        activeEventName?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setCheckinMsg(data.error ?? "No se pudo guardar el check-in.");
        return;
      }
      setActiveEvent(cleanEvent);
      onEventChange(cleanEvent);
      setCheckinMsg(`Check-in confirmado: ${cleanEvent}`);
    } catch {
      setCheckinMsg("Error de red al guardar el check-in.");
    } finally {
      setSavingCheckin(false);
    }
  }

  async function handleClearEvent() {
    if (!isDemo) {
      await fetch("/api/team/seller/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tagCode, action: "clear" }),
      }).catch(() => {});
    }
    setActiveEvent(null);
    setEventInput("");
    onEventChange(null);
    setCheckinMsg("Evento activo desactivado.");
  }

  async function handleCardFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setScanError(null);
    setSavedWaUrl(null);
    setScanning(true);

    try {
      const compressed = await compressCardPhoto(file);
      setPreviewThumb(compressed.dataUrl);
      setScanMeta(`Foto comprimida: ${compressed.kb} KB`);

      if (isDemo) {
        setDraft({
          nombre: "Ing. Alejandro Villarreal",
          empresa: "Maquinados del Norte S.A.",
          puesto: "Gerente de Compras",
          whatsapp: "528115439820",
          email: "avillarreal@maquinadosnorte.mx",
        });
        return;
      }

      const res = await fetch("/api/team/seller/scan-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tagCode,
          mimeType: "image/jpeg",
          imageBase64: compressed.base64,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        ocrUnavailable?: boolean;
        message?: string;
        extracted?: ScannedLeadDraft;
        scansRemaining?: number;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setScanError(data.error ?? "No se pudo leer la tarjeta.");
        return;
      }

      if (data.ocrUnavailable && data.message) {
        setScanMeta(`${compressed.kb} KB · ${data.message}`);
      } else if (typeof data.scansRemaining === "number") {
        setScanMeta(
          `Foto ${compressed.kb} KB · ${data.scansRemaining} escaneos OCR restantes hoy`
        );
      }

      setDraft(
        data.extracted ?? {
          nombre: "",
          empresa: "",
          puesto: "",
          whatsapp: "",
          email: "",
        }
      );
    } catch {
      setScanError("No se pudo procesar la foto seleccionada.");
    } finally {
      setScanning(false);
    }
  }

  async function handleSaveScannedLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setScanError(null);

    const waDigits = formatMexicoWhatsApp(draft.whatsapp);
    if (draft.nombre.trim().length < 2 || waDigits.length < 10) {
      setScanError("Nombre y WhatsApp (10 dígitos) son requeridos.");
      return;
    }

    const introMsg = `¡Hola ${draft.nombre.trim().split(/\s+/)[0]}! Un gusto conocerte${
      activeEvent ? ` en ${activeEvent}` : ""
    }. Soy ${sellerName}, te comparto mi tarjeta digital: ${publicUrl}`;
    const waLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(introMsg)}`;

    if (isDemo) {
      setSavedWaUrl(waLink);
      return;
    }

    setSavingLead(true);
    try {
      const res = await fetch("/api/team/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tagCode,
          prospectName: draft.nombre.trim(),
          prospectWhatsapp: waDigits,
          prospectCompany: draft.empresa.trim() || undefined,
          prospectRole: draft.puesto.trim() || undefined,
          prospectEmail: draft.email.trim() || undefined,
          interest: "Escáner Tarjeta Papel",
          source: "Escáner Tarjeta Papel",
          activeEventName: activeEvent ?? undefined,
          website: "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setScanError(data.error ?? "No se pudo guardar en el CRM.");
        return;
      }
      setSavedWaUrl(waLink);
    } catch {
      setScanError("Error de red al guardar el lead.");
    } finally {
      setSavingLead(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panel rápido de vendedor"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-polaris-border bg-white shadow-2xl sm:rounded-3xl">
        {/* Header — never wraps close button */}
        <div className="flex items-center justify-between gap-2 border-b border-polaris-border px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-polaris-ink">
              Panel de Vendedor · Chads
            </h2>
            <p className="truncate text-[11px] text-polaris-muted">
              {sellerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Volver a vista original"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-polaris-muted hover:bg-polaris-canvas hover:text-polaris-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!unlocked ? (
            <form onSubmit={handlePinSubmit} className="space-y-3" noValidate>
              <div className="flex items-center gap-2 text-xs font-semibold text-polaris-ink">
                <Lock className="h-4 w-4 text-chads-accent" />
                Acceso protegido con PIN
              </div>
              <p className="text-xs leading-relaxed text-polaris-muted">
                {isDemo
                  ? "Modo demo: ingresa cualquier PIN de 4+ dígitos (ej. 1234) para probar Check-in GPS y Escáner de tarjetas de papel."
                  : "Ingresa tu PIN corporativo para activar Check-in de eventos y escanear tarjetas de papel hacia tu CRM."}
              </p>

              <input
                type="password"
                inputMode="numeric"
                maxLength={16}
                autoComplete="off"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN (4–16 dígitos)"
                className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong px-3 py-2.5 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
              />

              {pinError ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {pinError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={verifyingPin}
                className="min-h-[48px] w-full rounded-xl bg-chads-accent px-4 py-3 text-sm font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
              >
                {verifyingPin ? "Verificando..." : "Desbloquear panel"}
              </button>
            </form>
          ) : (
            <>
              {/* Active Session Strip */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-polaris-border bg-polaris-canvas px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-polaris-ink">
                    {activeEvent ? `Evento: ${activeEvent}` : "Sin evento activo"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {activeEvent ? (
                    <button
                      type="button"
                      onClick={handleClearEvent}
                      className="min-h-[44px] rounded-lg px-2 text-xs font-medium text-polaris-muted hover:text-red-600"
                    >
                      Quitar
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleLockPanel}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-polaris-muted hover:text-polaris-ink"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Bloquear
                  </button>
                </div>
              </div>

              {/* Tool A: GPS Event Check-in */}
              <div className="space-y-3 rounded-2xl border border-polaris-border p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-polaris-ink">
                  <MapPin className="h-4 w-4 text-chads-accent" />
                  A. Check-in de Evento (GPS)
                </div>
                <p className="text-xs text-polaris-muted">
                  Etiqueta automáticamente todos los leads nuevos con la feria o
                  sede donde estás hoy.
                </p>

                <button
                  type="button"
                  onClick={handleDetectGps}
                  className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong bg-polaris-canvas px-3 py-2 text-xs font-semibold text-polaris-ink hover:bg-white"
                >
                  Detectar ubicación GPS (opcional)
                </button>

                {gpsStatus ? (
                  <p className="rounded-lg bg-polaris-infoBg px-3 py-1.5 font-mono text-[11px] text-polaris-infoInk">
                    {gpsStatus}
                  </p>
                ) : null}

                <form onSubmit={handleCheckinSubmit} className="space-y-2.5">
                  <input
                    type="text"
                    maxLength={120}
                    value={eventInput}
                    onChange={(e) => setEventInput(e.target.value)}
                    placeholder="Ej. Expo Manufactura - Cintermex"
                    className="min-h-[44px] w-full rounded-xl border border-polaris-borderStrong px-3 py-2 text-base text-polaris-ink focus:border-chads-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingCheckin}
                    className="min-h-[44px] w-full rounded-xl bg-polaris-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-black disabled:opacity-60"
                  >
                    {savingCheckin
                      ? "Guardando..."
                      : "Confirmar Check-in de Evento"}
                  </button>
                  {checkinMsg ? (
                    <p className="text-xs font-medium text-polaris-successInk">
                      {checkinMsg}
                    </p>
                  ) : null}
                </form>
              </div>

              {/* Tool B: Paper Business Card OCR Scanner */}
              <div className="space-y-3 rounded-2xl border border-polaris-border p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-polaris-ink">
                  <Camera className="h-4 w-4 text-chads-accent" />
                  B. Escáner de Tarjeta de Papel → CRM
                </div>
                <p className="text-xs text-polaris-muted">
                  Toma foto a la tarjeta física de tu prospecto para extraer sus
                  datos y escribirle por WhatsApp en segundos.
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleCardFileSelected}
                  className="sr-only"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={scanning}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-chads-accent px-3 py-2.5 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4" />
                    {scanning ? "Analizando..." : "Escanear tarjeta"}
                  </button>
                  {isDemo ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          nombre: "Ing. Alejandro Villarreal",
                          empresa: "Maquinados del Norte S.A.",
                          puesto: "Gerente de Compras",
                          whatsapp: "528115439820",
                          email: "avillarreal@maquinadosnorte.mx",
                        })
                      }
                      className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-polaris-borderStrong px-3 py-2 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-chads-accent" />
                      Simular
                    </button>
                  ) : null}
                </div>

                {previewThumb ? (
                  <div className="flex items-center gap-3 rounded-xl border border-polaris-border bg-polaris-canvas p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewThumb}
                      alt="Vista previa de tarjeta de papel"
                      className="h-12 w-16 rounded-lg object-cover"
                    />
                    <p className="text-[11px] text-polaris-muted">{scanMeta}</p>
                  </div>
                ) : null}

                {scanError ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {scanError}
                  </p>
                ) : null}

                {draft ? (
                  savedWaUrl ? (
                    <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-polaris-successBg p-3.5 text-center">
                      <CheckCircle2 className="mx-auto h-6 w-6 text-polaris-successInk" />
                      <p className="text-xs font-semibold text-polaris-successInk">
                        Contacto guardado en tu CRM Chads
                      </p>
                      <a
                        href={savedWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Enviar mi tarjeta por WhatsApp
                      </a>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSaveScannedLead}
                      className="space-y-2.5 rounded-xl border border-polaris-border bg-polaris-canvas/70 p-3"
                    >
                      <p className="text-xs font-semibold text-polaris-ink">
                        Valida los datos extraídos:
                      </p>
                      <input
                        type="text"
                        required
                        value={draft.nombre}
                        onChange={(e) =>
                          setDraft({ ...draft, nombre: e.target.value })
                        }
                        placeholder="Nombre completo *"
                        className="min-h-[44px] w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-base text-polaris-ink"
                      />
                      <input
                        type="tel"
                        inputMode="numeric"
                        required
                        value={draft.whatsapp}
                        onChange={(e) =>
                          setDraft({ ...draft, whatsapp: e.target.value })
                        }
                        placeholder="WhatsApp (10 dígitos) *"
                        className="min-h-[44px] w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-base text-polaris-ink"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={draft.empresa}
                          onChange={(e) =>
                            setDraft({ ...draft, empresa: e.target.value })
                          }
                          placeholder="Empresa"
                          className="min-h-[44px] w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-base text-polaris-ink"
                        />
                        <input
                          type="text"
                          value={draft.puesto}
                          onChange={(e) =>
                            setDraft({ ...draft, puesto: e.target.value })
                          }
                          placeholder="Puesto"
                          className="min-h-[44px] w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-base text-polaris-ink"
                        />
                      </div>
                      <input
                        type="email"
                        value={draft.email}
                        onChange={(e) =>
                          setDraft({ ...draft, email: e.target.value })
                        }
                        placeholder="Correo electrónico"
                        className="min-h-[44px] w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-base text-polaris-ink"
                      />
                      <button
                        type="submit"
                        disabled={savingLead}
                        className="min-h-[44px] w-full rounded-xl bg-polaris-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-black disabled:opacity-60"
                      >
                        {savingLead
                          ? "Guardando..."
                          : "Guardar en CRM y abrir WhatsApp"}
                      </button>
                    </form>
                  )
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
