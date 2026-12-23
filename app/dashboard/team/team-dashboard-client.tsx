"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import { ProfileQrCard } from "@/components/profile-qr-card";
import { sanitizeCsvCell } from "@/lib/security/sanitize";
import type { PlanTier } from "@/lib/plans/entitlements";
import type {
  CrmLeadRow,
  TeamCardRow,
  TeamCardStatus,
  TeamCheckinRow,
} from "@/lib/types/database";

export interface SafeTeamSeller {
  id: string;
  org_id: string;
  full_name: string;
  initials: string;
  role_title: string;
  city: string;
  phone_pretty: string;
  phone_e164: string;
  whatsapp_number: string;
  email: string | null;
  catalog_url: string | null;
  maps_url: string | null;
  note_title: string;
  note_text: string;
  active: boolean;
  has_pin: boolean;
  created_at: string;
  updated_at: string;
}

interface TeamDashboardClientProps {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
  };
  userEmail: string | null;
  mode: "live" | "demo";
  idDomain: string;
  unlocked: boolean;
  initialSellers: SafeTeamSeller[];
  initialCards: TeamCardRow[];
  initialLeads: CrmLeadRow[];
  initialCheckins: TeamCheckinRow[];
}

type TeamTab = "cards" | "sellers" | "leads" | "checkins";

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function TeamDashboardClient({
  org,
  userEmail,
  mode,
  idDomain,
  unlocked,
  initialSellers,
  initialCards,
  initialLeads,
  initialCheckins,
}: TeamDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<TeamTab>("cards");
  const [sellers, setSellers] = useState<SafeTeamSeller[]>(initialSellers);
  const [cards, setCards] = useState<TeamCardRow[]>(initialCards);
  const [leads] = useState<CrmLeadRow[]>(initialLeads);
  const [checkins] = useState<TeamCheckinRow[]>(initialCheckins);

  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [sellerFilter, setSellerFilter] = useState<string>("all");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [qrCard, setQrCard] = useState<TeamCardRow | null>(null);

  // New Seller Modal
  const [showSellerModal, setShowSellerModal] = useState(false);
  const [sName, setSName] = useState("");
  const [sRole, setSRole] = useState("");
  const [sCity, setSCity] = useState("Monterrey, NL");
  const [sPhone, setSPhone] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [sCatalog, setSCatalog] = useState("");
  const [sMaps, setSMaps] = useState("");
  const [sNote, setSNote] = useState("");
  const [sPin, setSPin] = useState("");
  const [savingSeller, setSavingSeller] = useState(false);
  const [sellerError, setSellerError] = useState<string | null>(null);

  // Rotate PIN Modal
  const [pinSeller, setPinSeller] = useState<SafeTeamSeller | null>(null);
  const [newPinValue, setNewPinValue] = useState("");
  const [savingPin, setSavingPin] = useState(false);

  // New Fleet Card Modal
  const [showCardModal, setShowCardModal] = useState(false);
  const [cCode, setCCode] = useState("");
  const [cSellerId, setCSellerId] = useState("");
  const [cExpoDefault, setCExpoDefault] = useState(false);
  const [savingCard, setSavingCard] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);

  const sellerById = useMemo(() => {
    const map = new Map<string, SafeTeamSeller>();
    for (const s of sellers) map.set(s.id, s);
    return map;
  }, [sellers]);

  const cardById = useMemo(() => {
    const map = new Map<string, TeamCardRow>();
    for (const c of cards) map.set(c.id, c);
    return map;
  }, [cards]);

  const distinctEvents = useMemo(() => {
    const set = new Set<string>();
    for (const l of leads) {
      if (l.active_event_name) set.add(l.active_event_name);
    }
    return Array.from(set).sort();
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (eventFilter !== "all" && l.active_event_name !== eventFilter) {
        return false;
      }
      if (sellerFilter !== "all" && l.seller_id !== sellerFilter) {
        return false;
      }
      if (!q) return true;
      return (
        l.full_name.toLowerCase().includes(q) ||
        (l.company ?? "").toLowerCase().includes(q) ||
        (l.phone ?? "").toLowerCase().includes(q) ||
        (l.active_event_name ?? "").toLowerCase().includes(q) ||
        (l.interest ?? "").toLowerCase().includes(q)
      );
    });
  }, [leads, search, eventFilter, sellerFilter]);

  function flashToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 3000);
  }

  async function handleCopyCardUrl(tagCode: string) {
    const url = `https://${idDomain}/c/${tagCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(tagCode);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore
    }
  }

  async function handleCreateSeller(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSellerError(null);

    if (mode === "demo") {
      const demo: SafeTeamSeller = {
        id: `demo-seller-${Date.now()}`,
        org_id: org.id,
        full_name: sName.trim(),
        initials: sName.trim().slice(0, 2).toUpperCase(),
        role_title: sRole.trim(),
        city: sCity.trim() || "Monterrey, NL",
        phone_pretty: sPhone.trim(),
        phone_e164: `+52${sPhone.replace(/\D/g, "")}`,
        whatsapp_number: `52${sPhone.replace(/\D/g, "")}`,
        email: sEmail.trim() || null,
        catalog_url: sCatalog.trim() || null,
        maps_url: sMaps.trim() || null,
        note_title: "Atención personalizada:",
        note_text: sNote.trim(),
        active: true,
        has_pin: Boolean(sPin.trim()),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setSellers((prev) => [demo, ...prev]);
      setShowSellerModal(false);
      flashToast("Vendedor creado (modo demo).");
      return;
    }

    setSavingSeller(true);
    try {
      const res = await fetch("/api/team/sellers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          full_name: sName.trim(),
          role_title: sRole.trim(),
          city: sCity.trim(),
          phone_pretty: sPhone.trim(),
          whatsapp_number: sPhone.trim(),
          email: sEmail.trim() || undefined,
          catalog_url: sCatalog.trim() || undefined,
          maps_url: sMaps.trim() || undefined,
          note_text: sNote.trim() || undefined,
          pin: sPin.trim() || undefined,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        seller?: SafeTeamSeller;
      };
      if (!res.ok || !payload.seller) {
        setSellerError(payload.error ?? "No se pudo dar de alta al vendedor.");
        return;
      }
      setSellers((prev) => [payload.seller!, ...prev]);
      setSName("");
      setSRole("");
      setSPhone("");
      setSEmail("");
      setSCatalog("");
      setSMaps("");
      setSNote("");
      setSPin("");
      setShowSellerModal(false);
      flashToast("Vendedor agregado a tu equipo Chads.");
    } catch {
      setSellerError("Error de red al guardar el vendedor.");
    } finally {
      setSavingSeller(false);
    }
  }

  async function handleRotatePin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pinSeller) return;
    const clean = newPinValue.trim();
    if (clean.length < 4 || clean.length > 16) return;

    if (mode === "demo") {
      setSellers((prev) =>
        prev.map((s) => (s.id === pinSeller.id ? { ...s, has_pin: true } : s))
      );
      setPinSeller(null);
      setNewPinValue("");
      flashToast("PIN actualizado (modo demo).");
      return;
    }

    setSavingPin(true);
    try {
      const res = await fetch(`/api/team/sellers/${pinSeller.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: clean }),
      });
      if (res.ok) {
        setSellers((prev) =>
          prev.map((s) =>
            s.id === pinSeller.id ? { ...s, has_pin: true } : s
          )
        );
        setPinSeller(null);
        setNewPinValue("");
        flashToast(`PIN actualizado con hash seguro para ${pinSeller.full_name}.`);
      }
    } finally {
      setSavingPin(false);
    }
  }

  async function handleCreateCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCardError(null);

    if (mode === "demo") {
      const code = cCode.trim().toUpperCase() || `TM-${Date.now().toString().slice(-3)}`;
      const demoCard: TeamCardRow = {
        id: `demo-card-${Date.now()}`,
        org_id: org.id,
        tag_code: code,
        seller_id: cSellerId || null,
        status: cSellerId ? "active" : "unassigned",
        expo_mode_default: cExpoDefault,
        active_event_name: null,
        active_event_checkin_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setCards((prev) => [demoCard, ...prev]);
      setShowCardModal(false);
      setCCode("");
      flashToast(`Tarjeta ${code} creada (modo demo).`);
      return;
    }

    setSavingCard(true);
    try {
      const res = await fetch("/api/team/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          tag_code: cCode.trim() || undefined,
          seller_id: cSellerId || null,
          expo_mode_default: cExpoDefault,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        card?: TeamCardRow;
      };
      if (!res.ok || !payload.card) {
        setCardError(payload.error ?? "No se pudo crear la tarjeta.");
        return;
      }
      setCards((prev) => [payload.card!, ...prev]);
      setCCode("");
      setCSellerId("");
      setCExpoDefault(false);
      setShowCardModal(false);
      flashToast(`Tarjeta ${payload.card.tag_code} lista para grabar en chip NFC.`);
    } catch {
      setCardError("Error de red al crear la tarjeta.");
    } finally {
      setSavingCard(false);
    }
  }

  async function handleReassignCard(
    card: TeamCardRow,
    patch: {
      sellerId?: string | null;
      status?: TeamCardStatus;
      expoModeDefault?: boolean;
    }
  ) {
    const nextSellerId =
      patch.sellerId !== undefined ? patch.sellerId : card.seller_id;
    const nextStatus =
      patch.status ??
      (patch.sellerId !== undefined
        ? nextSellerId
          ? "active"
          : "unassigned"
        : card.status);
    const nextExpo =
      patch.expoModeDefault !== undefined
        ? patch.expoModeDefault
        : card.expo_mode_default;

    setCards((prev) =>
      prev.map((c) =>
        c.id === card.id
          ? {
              ...c,
              seller_id: nextSellerId,
              status: nextStatus,
              expo_mode_default: nextExpo,
            }
          : c
      )
    );

    if (mode === "demo") {
      flashToast(`Tarjeta ${card.tag_code} actualizada al instante.`);
      return;
    }

    const res = await fetch(
      `/api/team/cards/${encodeURIComponent(card.tag_code)}/reassign`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }
    );

    if (res.ok) {
      flashToast(
        `Tarjeta ${card.tag_code} actualizada sin reimprimir el plástico.`
      );
    }
  }

  function handleExportSafeCsv() {
    const headers = [
      "fecha",
      "evento",
      "vendedor",
      "tarjeta",
      "prospecto",
      "empresa",
      "puesto",
      "whatsapp",
      "correo",
      "interes",
      "origen",
    ];
    const rows = [
      headers.join(","),
      ...filteredLeads.map((l) => {
        const sellerName = l.seller_id
          ? sellerById.get(l.seller_id)?.full_name ?? "—"
          : "—";
        const cardCode = l.team_card_id
          ? cardById.get(l.team_card_id)?.tag_code ?? "—"
          : "—";
        return [
          l.created_at,
          l.active_event_name || "General",
          sellerName,
          cardCode,
          l.full_name,
          l.company,
          l.prospect_role,
          l.phone,
          l.email,
          l.interest,
          l.source,
        ]
          .map(sanitizeCsvCell)
          .join(",");
      }),
    ];

    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chads-teams-leads-${org.slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <PolarisShell
      activeNav="team"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={userEmail}
      mode={mode}
      searchValue={search}
      onSearchChange={setSearch}
      headerTitle="Equipo B2B"
      headerMeta={`${cards.length} tarjetas · ${sellers.length} vendedores`}
      headerStatus="Flota activa"
    >
      <div className="space-y-4">
        {/* Row 1: Clean Eyebrow + H1 + 2 Right Buttons */}
        <div
          data-tour="team-workspace"
          className="flex flex-wrap items-end justify-between gap-3"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Equipo · {cards.length} tarjetas · {sellers.length} vendedores
            </p>
            <h1 className="mt-0.5 text-[26px] font-black tracking-[-0.025em] text-[#111111]">
              Equipo
            </h1>
          </div>

          {unlocked ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSellerModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <Users className="h-3.5 w-3.5 text-slate-500" />
                Agregar vendedor
              </button>

              <button
                type="button"
                onClick={() => setShowCardModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva tarjeta NFC
              </button>
            </div>
          ) : null}
        </div>

        {toastMsg ? (
          <div className="rounded-xl border border-emerald-200 bg-polaris-successBg px-4 py-2.5 text-xs font-medium text-polaris-successInk">
            {toastMsg}
          </div>
        ) : null}

        {!unlocked ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF5F0] text-[#FF5500]">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-black text-[#111111]">
              Disponible en Chad Teams y Chads Enterprise
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
              Administra hasta 25 tarjetas físicas NFC con reasignación en 1
              clic, Modo Expo para ferias, Check-in GPS y escáner OCR.
            </p>
            <Link
              href="/dashboard/plans"
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#C2410C]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Activar Chad Teams
            </Link>
          </div>
        ) : (
          <>
            {/* Row 2: Search Bar + Compact Live Link + Export CSV */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar tarjeta, vendedor, empresa o evento..."
                  className="w-full rounded-xl border border-slate-200/90 bg-white py-2.5 pl-10 pr-4 text-[13px] text-[#111111] shadow-2xs placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <a
                href={`https://${idDomain}/c/${cards[0]?.tag_code ?? "demo"}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:text-[#111111]"
              >
                <span>Ver tarjeta</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>

              <button
                type="button"
                onClick={handleExportSafeCsv}
                title="Exportar leads CSV"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:text-[#111111]"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>

            {/* Row 3: Clickable 2-Line KPI Filter Cards Strip (Switches Active Section) */}
            <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => setActiveTab("cards")}
                className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                  activeTab === "cards"
                    ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                    activeTab === "cards" ? "text-[#FF5500]" : "text-slate-500"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-[#FF5500]" />
                  Tarjetas NFC
                </p>
                <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                  {cards.filter((c) => c.status === "active").length}
                  <span className="ml-1 text-sm font-normal text-slate-400">
                    / {cards.length}
                  </span>
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("sellers")}
                className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                  activeTab === "sellers"
                    ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                    activeTab === "sellers"
                      ? "text-[#FF5500]"
                      : "text-slate-500"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Vendedores
                </p>
                <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                  {sellers.filter((s) => s.active).length}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("leads")}
                className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                  activeTab === "leads"
                    ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                    activeTab === "leads" ? "text-[#FF5500]" : "text-slate-500"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-sky-500" />
                  Leads capturados
                </p>
                <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                  {leads.length}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("checkins")}
                className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                  activeTab === "checkins"
                    ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                    activeTab === "checkins"
                      ? "text-[#FF5500]"
                      : "text-slate-500"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-violet-500" />
                  Check-ins ({distinctEvents.length} ev.)
                </p>
                <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                  {checkins.length}
                </p>
              </button>
            </section>

            {/* TAB 1: FLEET CARDS + 1-CLICK REASSIGNMENT */}
            {activeTab === "cards" ? (
              <section className="rounded-xl border border-polaris-border bg-white shadow-polaris">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-polaris-border px-5 py-3.5">
                  <div>
                    <h2 className="text-sm font-semibold text-polaris-ink">
                      Flota NFC y Reasignación por Rotación (1 clic)
                    </h2>
                    <p className="text-[11px] text-polaris-muted">
                      Cada chip guarda solo su código permanente. Cambia el
                      vendedor asignado y el plástico se actualiza al instante.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                        <th className="px-5 py-2.5">Código NFC</th>
                        <th className="px-4 py-2.5">Vendedor asignado (1 clic)</th>
                        <th className="px-4 py-2.5">Modo Expo</th>
                        <th className="px-4 py-2.5">Evento activo</th>
                        <th className="px-5 py-2.5 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-polaris-border">
                      {cards.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-10 text-center text-xs text-polaris-muted"
                          >
                            Aún no has creado tarjetas de flota. Haz clic en
                            &ldquo;Nueva tarjeta NFC&rdquo; para comenzar.
                          </td>
                        </tr>
                      ) : (
                        cards.map((card) => (
                          <tr
                            key={card.id}
                            className="hover:bg-polaris-surfaceHover"
                          >
                            <td className="px-5 py-3.5">
                              <p className="font-mono font-semibold text-polaris-ink">
                                {card.tag_code}
                              </p>
                              <span
                                className={
                                  card.status === "active"
                                    ? "inline-block rounded-full bg-polaris-successBg px-2 py-0.5 text-[10px] font-medium text-polaris-successInk"
                                    : "inline-block rounded-full bg-polaris-canvas px-2 py-0.5 text-[10px] font-medium text-polaris-muted"
                                }
                              >
                                {card.status === "active"
                                  ? "Activa"
                                  : card.status === "unassigned"
                                    ? "Sin asignar"
                                    : "Suspendida"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1.5">
                                <RefreshCw className="h-3.5 w-3.5 text-polaris-subtle" />
                                <select
                                  value={card.seller_id ?? ""}
                                  onChange={(e) =>
                                    handleReassignCard(card, {
                                      sellerId: e.target.value || null,
                                    })
                                  }
                                  className="rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs font-medium text-polaris-ink focus:border-chads-accent focus:outline-none"
                                >
                                  <option value="">— Sin asignar —</option>
                                  {sellers.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.full_name} ({s.role_title})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleReassignCard(card, {
                                    expoModeDefault: !card.expo_mode_default,
                                  })
                                }
                                className={
                                  card.expo_mode_default
                                    ? "rounded-full bg-chads-accent/15 px-2.5 py-1 text-[11px] font-semibold text-chads-accent"
                                    : "rounded-full border border-polaris-border bg-white px-2.5 py-1 text-[11px] text-polaris-muted hover:text-polaris-ink"
                                }
                              >
                                {card.expo_mode_default
                                  ? "Modo Expo ON"
                                  : "Abierto"}
                              </button>
                            </td>
                            <td className="px-4 py-3.5 text-polaris-muted">
                              {card.active_event_name ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-polaris-infoBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-infoInk">
                                  <MapPin className="h-3 w-3" />
                                  {card.active_event_name}
                                </span>
                              ) : (
                                "General"
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopyCardUrl(card.tag_code)}
                                  title="Copiar URL NFC"
                                  className="rounded-lg border border-polaris-border bg-white p-1.5 text-polaris-muted hover:bg-polaris-canvas hover:text-polaris-ink"
                                >
                                  {copiedCode === card.tag_code ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQrCard(card)}
                                  title="Ver QR"
                                  className="rounded-lg border border-polaris-border bg-white p-1.5 text-polaris-muted hover:bg-polaris-canvas hover:text-polaris-ink"
                                >
                                  <QrCode className="h-3.5 w-3.5" />
                                </button>
                                <a
                                  href={`https://${idDomain}/c/${card.tag_code}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Abrir perfil ejecutivo"
                                  className="rounded-lg border border-polaris-border bg-white p-1.5 text-polaris-muted hover:bg-polaris-canvas hover:text-polaris-ink"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {/* TAB 2: SELLERS & PIN MANAGEMENT */}
            {activeTab === "sellers" ? (
              <section className="rounded-xl border border-polaris-border bg-white shadow-polaris">
                <div className="border-b border-polaris-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-polaris-ink">
                    Equipo de Vendedores y PIN de Campo
                  </h2>
                  <p className="text-[11px] text-polaris-muted">
                    Cada asesor tiene un PIN individual cifrado (`scrypt`) para
                    desbloquear Check-in GPS y Escáner OCR desde su tarjeta.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                        <th className="px-5 py-2.5">Asesor</th>
                        <th className="px-4 py-2.5">Ciudad / Contacto</th>
                        <th className="px-4 py-2.5">PIN de campo</th>
                        <th className="px-5 py-2.5 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-polaris-border">
                      {sellers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-10 text-center text-xs text-polaris-muted"
                          >
                            Agrega tu primer vendedor para asignarle tarjetas
                            NFC.
                          </td>
                        </tr>
                      ) : (
                        sellers.map((s) => (
                          <tr
                            key={s.id}
                            className="hover:bg-polaris-surfaceHover"
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-polaris-ink font-mono text-xs font-bold text-white">
                                  {s.initials}
                                </span>
                                <div>
                                  <p className="font-semibold text-polaris-ink">
                                    {s.full_name}
                                  </p>
                                  <p className="text-[11px] text-polaris-muted">
                                    {s.role_title}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-polaris-muted">
                              <p>{s.city}</p>
                              <p className="font-mono text-[11px]">
                                {s.phone_pretty}
                                {s.email ? ` · ${s.email}` : ""}
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              {s.has_pin ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-successInk">
                                  <KeyRound className="h-3 w-3" />
                                  PIN configurado
                                </span>
                              ) : (
                                <span className="rounded-full bg-polaris-warnBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-warnInk">
                                  Sin PIN
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setPinSeller(s);
                                  setNewPinValue("");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
                              >
                                <KeyRound className="h-3.5 w-3.5 text-chads-accent" />
                                {s.has_pin ? "Rotar PIN" : "Asignar PIN"}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {/* TAB 3: LEADS BY EVENT + SAFE CSV EXPORT */}
            {activeTab === "leads" ? (
              <section className="rounded-xl border border-polaris-border bg-white shadow-polaris">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-polaris-border px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-polaris-subtle" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar prospecto o empresa..."
                        className="rounded-lg border border-polaris-borderStrong bg-white py-1.5 pl-8 pr-2.5 text-xs text-polaris-ink focus:border-chads-accent focus:outline-none"
                      />
                    </div>

                    <select
                      value={eventFilter}
                      onChange={(e) => setEventFilter(e.target.value)}
                      className="rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink"
                    >
                      <option value="all">Todos los eventos</option>
                      {distinctEvents.map((ev) => (
                        <option key={ev} value={ev}>
                          {ev}
                        </option>
                      ))}
                    </select>

                    <select
                      value={sellerFilter}
                      onChange={(e) => setSellerFilter(e.target.value)}
                      className="rounded-lg border border-polaris-borderStrong bg-white px-2.5 py-1.5 text-xs text-polaris-ink"
                    >
                      <option value="all">Todos los vendedores</option>
                      {sellers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.full_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportSafeCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-polaris-borderStrong bg-white px-3 py-1.5 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
                  >
                    <Download className="h-3.5 w-3.5 text-polaris-muted" />
                    Exportar CSV seguro
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                        <th className="px-5 py-2.5">Fecha</th>
                        <th className="px-4 py-2.5">Prospecto</th>
                        <th className="px-4 py-2.5">Vendedor</th>
                        <th className="px-4 py-2.5">Evento</th>
                        <th className="px-4 py-2.5">Origen / Interés</th>
                        <th className="px-5 py-2.5 text-right">WhatsApp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-polaris-border">
                      {filteredLeads.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-5 py-10 text-center text-xs text-polaris-muted"
                          >
                            No hay leads para los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((lead) => {
                          const seller = lead.seller_id
                            ? sellerById.get(lead.seller_id)
                            : null;
                          const waDigits = (lead.phone ?? "").replace(/\D/g, "");
                          return (
                            <tr
                              key={lead.id}
                              className="hover:bg-polaris-surfaceHover"
                            >
                              <td className="px-5 py-3 text-polaris-muted">
                                {formatDateTime(lead.created_at)}
                              </td>
                              <td className="px-4 py-3">
                                <p className="font-semibold text-polaris-ink">
                                  {lead.full_name}
                                </p>
                                <p className="text-[11px] text-polaris-muted">
                                  {[lead.company, lead.prospect_role, lead.phone]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-polaris-ink">
                                {seller ? seller.full_name : "—"}
                              </td>
                              <td className="px-4 py-3">
                                <span className="rounded-full bg-polaris-infoBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-infoInk">
                                  {lead.active_event_name || "General"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-polaris-muted">
                                {lead.interest || lead.source}
                              </td>
                              <td className="px-5 py-3 text-right">
                                {waDigits ? (
                                  <a
                                    href={`https://wa.me/${waDigits}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg border border-polaris-border bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-polaris-canvas"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    Abrir
                                  </a>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}

            {/* TAB 4: GPS CHECK-INS */}
            {activeTab === "checkins" ? (
              <section className="rounded-xl border border-polaris-border bg-white shadow-polaris">
                <div className="border-b border-polaris-border px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-polaris-ink">
                    Historial de Check-ins GPS en Ferias y Sedes
                  </h2>
                  <p className="text-[11px] text-polaris-muted">
                    Registro voluntario activado únicamente por el vendedor
                    desde su Panel con PIN.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                        <th className="px-5 py-2.5">Fecha</th>
                        <th className="px-4 py-2.5">Evento / Sede</th>
                        <th className="px-4 py-2.5">Vendedor / Tarjeta</th>
                        <th className="px-5 py-2.5 text-right">Ubicación</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-polaris-border">
                      {checkins.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-10 text-center text-xs text-polaris-muted"
                          >
                            Aún no hay check-ins GPS registrados.
                          </td>
                        </tr>
                      ) : (
                        checkins.map((c) => {
                          const seller = c.seller_id
                            ? sellerById.get(c.seller_id)
                            : null;
                          const card = cardById.get(c.card_id);
                          return (
                            <tr
                              key={c.id}
                              className="hover:bg-polaris-surfaceHover"
                            >
                              <td className="px-5 py-3 text-polaris-muted">
                                {formatDateTime(c.created_at)}
                              </td>
                              <td className="px-4 py-3 font-semibold text-polaris-ink">
                                {c.event_name}
                              </td>
                              <td className="px-4 py-3 text-polaris-muted">
                                {seller ? seller.full_name : "—"}
                                {card ? (
                                  <span className="ml-1.5 font-mono text-[11px]">
                                    ({card.tag_code})
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-5 py-3 text-right">
                                {c.lat !== null && c.lng !== null ? (
                                  <a
                                    href={`https://maps.google.com/?q=${c.lat},${c.lng}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-mono text-[11px] text-chads-accent hover:underline"
                                  >
                                    <MapPin className="h-3 w-3" />
                                    {c.lat}, {c.lng}
                                    {c.accuracy_m ? ` (±${c.accuracy_m}m)` : ""}
                                  </a>
                                ) : (
                                  <span className="text-polaris-subtle">
                                    Sin coordenadas
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>

      {/* Create Seller Modal */}
      {showSellerModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <h2 className="text-sm font-semibold text-polaris-ink">
                Dar de alta vendedor (Chad Teams)
              </h2>
              <button
                type="button"
                onClick={() => setShowSellerModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSeller} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  placeholder="Ej. Carlos Garza"
                  className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    Puesto *
                  </label>
                  <input
                    type="text"
                    required
                    value={sRole}
                    onChange={(e) => setSRole(e.target.value)}
                    placeholder="Director Comercial"
                    className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={sCity}
                    onChange={(e) => setSCity(e.target.value)}
                    className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    WhatsApp (10 dígitos) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={sPhone}
                    onChange={(e) => setSPhone(e.target.value)}
                    placeholder="81 1234 5678"
                    className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    PIN de campo (4–16)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={sPin}
                    onChange={(e) => setSPin(e.target.value)}
                    placeholder="Ej. 482910"
                    className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Correo corporativo
                </label>
                <input
                  type="email"
                  value={sEmail}
                  onChange={(e) => setSEmail(e.target.value)}
                  className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    URL Catálogo
                  </label>
                  <input
                    type="url"
                    value={sCatalog}
                    onChange={(e) => setSCatalog(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-xs text-polaris-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-polaris-ink">
                    URL Google Maps
                  </label>
                  <input
                    type="url"
                    value={sMaps}
                    onChange={(e) => setSMaps(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-xs text-polaris-ink"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Nota ejecutiva (horario o especialidad)
                </label>
                <textarea
                  rows={2}
                  value={sNote}
                  onChange={(e) => setSNote(e.target.value)}
                  className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-xs text-polaris-ink"
                />
              </div>
              {sellerError ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {sellerError}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSellerModal(false)}
                  className="rounded-lg border border-polaris-border px-3 py-2 text-xs text-polaris-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSeller}
                  className="rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                >
                  {savingSeller ? "Guardando..." : "Guardar vendedor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Create Fleet Card Modal */}
      {showCardModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-polaris-border pb-3">
              <h2 className="text-sm font-semibold text-polaris-ink">
                Nueva tarjeta física de flota NFC
              </h2>
              <button
                type="button"
                onClick={() => setShowCardModal(false)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCard} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Código permanente del chip (opcional)
                </label>
                <input
                  type="text"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                  placeholder="Ej. TM-001 (dejar vacío para generar automático)"
                  className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 font-mono text-xs text-polaris-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Asignar a vendedor
                </label>
                <select
                  value={cSellerId}
                  onChange={(e) => setCSellerId(e.target.value)}
                  className="w-full rounded-lg border border-polaris-borderStrong bg-white px-3 py-2 text-xs text-polaris-ink"
                >
                  <option value="">— Dejar sin asignar por ahora —</option>
                  {sellers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} ({s.role_title})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-polaris-border bg-polaris-canvas px-3 py-2.5 text-xs">
                <span className="font-medium text-polaris-ink">
                  Activar Modo Expo por defecto (modal intercambio suave)
                </span>
                <input
                  type="checkbox"
                  checked={cExpoDefault}
                  onChange={(e) => setCExpoDefault(e.target.checked)}
                  className="h-4 w-4 accent-chads-accent"
                />
              </label>
              {cardError ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {cardError}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCardModal(false)}
                  className="rounded-lg border border-polaris-border px-3 py-2 text-xs text-polaris-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCard}
                  className="rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                >
                  {savingCard ? "Creando..." : "Crear tarjeta NFC"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Rotate PIN Modal */}
      {pinSeller ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-polaris-border pb-3">
              <h2 className="text-sm font-semibold text-polaris-ink">
                PIN de campo · {pinSeller.full_name}
              </h2>
              <button
                type="button"
                onClick={() => setPinSeller(null)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRotatePin} className="space-y-3">
              <p className="text-xs text-polaris-muted">
                El PIN se guarda con hash salted (`scrypt`) y nunca se muestra
                ni se expone al público.
              </p>
              <input
                type="password"
                inputMode="numeric"
                required
                minLength={4}
                maxLength={16}
                value={newPinValue}
                onChange={(e) => setNewPinValue(e.target.value)}
                placeholder="Nuevo PIN (4–16 dígitos)"
                className="w-full rounded-lg border border-polaris-borderStrong px-3 py-2 text-sm text-polaris-ink"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPinSeller(null)}
                  className="rounded-lg border border-polaris-border px-3 py-2 text-xs text-polaris-muted"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
                >
                  {savingPin ? "Guardando..." : "Guardar PIN"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Card QR Modal */}
      {qrCard ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-polaris-border bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-polaris-border pb-3">
              <div>
                <h2 className="text-sm font-semibold text-polaris-ink">
                  QR de respaldo · {qrCard.tag_code}
                </h2>
                <p className="text-[11px] text-polaris-muted">
                  Imprímelo al reverso de la tarjeta PVC o compártelo en ferias.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrCard(null)}
                className="rounded-lg p-1 text-polaris-muted hover:bg-polaris-canvas"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ProfileQrCard
              url={`https://${idDomain}/c/${qrCard.tag_code}`}
              handle={qrCard.tag_code.toLowerCase()}
              accentColor={org.brandColor}
            />
          </div>
        </div>
      ) : null}
    </PolarisShell>
  );
}
