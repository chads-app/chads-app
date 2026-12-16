"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Activity,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Home,
  MessageCircle,
  MoreVertical,
  Nfc,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import type {
  DashboardSnapshot,
  DashboardStoreOption,
  TagPerformanceRow,
  TapLogEntry,
} from "@/lib/dashboard/data";
import type { FlowMode } from "@/lib/types/database";
import { ChadsLogo } from "@/components/chads-logo";
import { DemoSwitcherBanner } from "@/components/demo-switcher-banner";

type DevTab = "cards" | "logs" | "stores" | "developers";

const MONOGRAM_PALETTE = [
  "bg-[#E11D74] text-white",
  "bg-[#22C55E] text-black",
  "bg-[#A855F7] text-white",
  "bg-[#06B6D4] text-black",
  "bg-[#FF5500] text-black",
  "bg-[#3B82F6] text-white",
  "bg-[#EC4899] text-white",
  "bg-[#10B981] text-black",
] as const;

function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_PALETTE[hash % MONOGRAM_PALETTE.length];
}

function getTagMonogram(code: string, storeName: string): string {
  const letters = code.replace(/[^A-Z]/gi, "");
  if (letters.length >= 2) return letters.slice(0, 2).toUpperCase();
  return storeName.slice(0, 2).toUpperCase() || "CH";
}

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatLogTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

const FLOW_META: Record<
  FlowMode,
  { label: string; short: string; icon: typeof MessageCircle }
> = {
  incentive_whatsapp: {
    label: "WhatsApp Bridge",
    short: "WhatsApp",
    icon: MessageCircle,
  },
  incentive_form: {
    label: "Form Incentivo",
    short: "Form",
    icon: Sparkles,
  },
  direct_redirect: {
    label: "Redirect Directo",
    short: "Directo",
    icon: ExternalLink,
  },
};

export function CardsDevClient({
  initialSnapshot,
  initialTab,
}: {
  initialSnapshot: DashboardSnapshot;
  initialTab: DevTab;
}) {
  const [activeTab, setActiveTab] = useState<DevTab>(initialTab);
  const [stores, setStores] = useState<DashboardStoreOption[]>(
    initialSnapshot.stores
  );
  const [rows, setRows] = useState<TagPerformanceRow[]>(initialSnapshot.rows);
  const [search, setSearch] = useState("");
  const [flowFilter, setFlowFilter] = useState<"all" | FlowMode>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Technical Tap Reads Log state
  const [taps, setTaps] = useState<TapLogEntry[]>(initialSnapshot.recentTaps);
  const [refreshingLogs, setRefreshingLogs] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [logTagFilter, setLogTagFilter] = useState("all");
  const [logStoreFilter, setLogStoreFilter] = useState("all");
  const [logStaffFilter, setLogStaffFilter] = useState("all");
  const [logStatusFilter, setLogStatusFilter] = useState<
    "all" | "verified" | "identified" | "converted"
  >("all");

  // Create NFC card drawer state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [storeId, setStoreId] = useState(initialSnapshot.stores[0]?.id ?? "");
  const [tagCode, setTagCode] = useState("");
  const [staffName, setStaffName] = useState("");
  const [flowMode, setFlowMode] = useState<FlowMode>("incentive_whatsapp");
  const [destinationUrl, setDestinationUrl] = useState(
    "https://tienda.ejemplo.mx"
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialSnapshot.org.whatsappDefaultNumber ?? "+525512345678"
  );
  const [incentiveTitle, setIncentiveTitle] = useState(
    "10% OFF en tu próxima compra online"
  );
  const [incentiveCode, setIncentiveCode] = useState("TIENDA10");
  const [enableSignature, setEnableSignature] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [lastCreatedUrl, setLastCreatedUrl] = useState<string | null>(null);

  // Edit NFC card drawer state
  const [editingTag, setEditingTag] = useState<TagPerformanceRow | null>(null);
  const [editStoreId, setEditStoreId] = useState("");
  const [editStaffName, setEditStaffName] = useState("");
  const [editFlowMode, setEditFlowMode] = useState<FlowMode>("incentive_whatsapp");
  const [editDestinationUrl, setEditDestinationUrl] = useState("");
  const [editWhatsappNumber, setEditWhatsappNumber] = useState("");
  const [editIncentiveTitle, setEditIncentiveTitle] = useState("");
  const [editIncentiveCode, setEditIncentiveCode] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingTag, setDeletingTag] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // New store form state (Stores tab)
  const [newStoreName, setNewStoreName] = useState("");
  const [newStoreCity, setNewStoreCity] = useState("CDMX");
  const [creatingStore, setCreatingStore] = useState(false);
  const [storeError, setStoreError] = useState<string | null>(null);

  const idOrigin = `https://${initialSnapshot.idDomain}`;
  const pixelSnippet = `<script src="${idOrigin}/chads-pixel.js" data-org="${initialSnapshot.org.slug}" defer></script>`;
  const webhookEndpoint = `https://app.chads.mx/api/webhooks/orders?org=${initialSnapshot.org.slug}`;

  const orgInitials =
    initialSnapshot.org.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "CH";

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (flowFilter !== "all" && row.flowMode !== flowFilter) return false;
      if (!q) return true;
      return (
        row.tagCode.toLowerCase().includes(q) ||
        row.storeName.toLowerCase().includes(q) ||
        (row.storeCity ?? "").toLowerCase().includes(q) ||
        (row.staffName ?? "").toLowerCase().includes(q) ||
        row.destinationUrl.toLowerCase().includes(q)
      );
    });
  }, [rows, search, flowFilter]);

  const tagFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(r.tagCode);
    for (const t of taps) set.add(t.tagCode);
    return Array.from(set).sort();
  }, [rows, taps]);

  const staffFilterOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      if (r.staffName) set.add(r.staffName);
    }
    for (const t of taps) {
      if (t.staffName) set.add(t.staffName);
    }
    return Array.from(set).sort();
  }, [rows, taps]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return taps.filter((tap) => {
      if (logTagFilter !== "all" && tap.tagCode !== logTagFilter) return false;
      if (logStoreFilter !== "all" && tap.storeId !== logStoreFilter) return false;
      if (logStaffFilter !== "all" && (tap.staffName ?? "") !== logStaffFilter) {
        return false;
      }
      if (logStatusFilter === "verified" && !tap.isVerifiedTap) return false;
      if (logStatusFilter === "identified" && !tap.identitySource) return false;
      if (logStatusFilter === "converted" && tap.attributedTotalMxn === null) {
        return false;
      }
      if (!q) return true;
      return (
        tap.tagCode.toLowerCase().includes(q) ||
        tap.storeName.toLowerCase().includes(q) ||
        (tap.staffName ?? "").toLowerCase().includes(q) ||
        (tap.claimCode ?? "").toLowerCase().includes(q) ||
        tap.chadsPid.toLowerCase().includes(q) ||
        (tap.identityContact ?? "").toLowerCase().includes(q) ||
        (tap.attributedOrderId ?? "").toLowerCase().includes(q)
      );
    });
  }, [
    taps,
    logSearch,
    logTagFilter,
    logStoreFilter,
    logStaffFilter,
    logStatusFilter,
  ]);

  async function handleRefreshLogs() {
    if (initialSnapshot.mode === "demo") return;
    setRefreshingLogs(true);
    try {
      const res = await fetch(
        `/api/taps?org=${encodeURIComponent(initialSnapshot.org.slug)}`,
        { cache: "no-store" }
      );
      const payload = (await res.json().catch(() => null)) as {
        taps?: TapLogEntry[];
      } | null;
      if (res.ok && payload?.taps) {
        setTaps(payload.taps);
      }
    } finally {
      setRefreshingLogs(false);
    }
  }

  function handleExportLogsCsv() {
    const header = [
      "timestamp",
      "tag_code",
      "store",
      "staff",
      "verified_nfc",
      "chip_counter",
      "device_os",
      "claim_code",
      "chads_pid",
      "identity_source",
      "identity_contact",
      "order_id",
      "platform",
      "order_total_mxn",
      "staff_commission_mxn",
    ];
    const lines = [
      header.join(","),
      ...filteredLogs.map((t) =>
        [
          t.createdAt,
          t.tagCode,
          t.storeName,
          t.staffName,
          t.isVerifiedTap,
          t.chipCounter,
          t.deviceOs,
          t.claimCode,
          t.chadsPid,
          t.identitySource,
          t.identityContact,
          t.attributedOrderId,
          t.attributedPlatform,
          t.attributedTotalMxn,
          t.staffCommissionMxn,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `chads-lecturas-${initialSnapshot.org.slug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(
        () => setCopiedId((curr) => (curr === id ? null : curr)),
        2000
      );
    } catch {
      // Clipboard unavailable
    }
  }

  function openEdit(row: TagPerformanceRow) {
    setOpenMenuId(null);
    setEditingTag(row);
    setEditStoreId(row.storeId);
    setEditStaffName(row.staffName ?? "");
    setEditFlowMode(row.flowMode);
    setEditDestinationUrl(row.destinationUrl);
    setEditWhatsappNumber(row.whatsappNumber ?? "");
    setEditIncentiveTitle(row.incentiveTitle ?? "");
    setEditIncentiveCode(row.incentiveCode ?? "");
    setEditIsActive(row.isActive);
    setEditError(null);
  }

  async function handleCreateTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);
    setLastCreatedUrl(null);

    if (!storeId) {
      setCreateError("Selecciona una sucursal.");
      return;
    }

    const selectedStore = stores.find((s) => s.id === storeId);

    if (initialSnapshot.mode === "demo") {
      const code = (
        tagCode.trim() || `CHD-${Math.floor(1100 + Math.random() * 8800)}`
      ).toUpperCase();
      const newRow: TagPerformanceRow = {
        tagId: `demo-${Date.now()}`,
        tagCode: code,
        storeId,
        storeName: selectedStore?.name ?? "Sucursal",
        storeCity: selectedStore?.city ?? null,
        staffName: staffName.trim() || null,
        flowMode,
        destinationUrl: destinationUrl.trim(),
        whatsappNumber:
          flowMode === "incentive_whatsapp" ? whatsappNumber.trim() || null : null,
        incentiveTitle:
          flowMode !== "direct_redirect" ? incentiveTitle.trim() || null : null,
        incentiveCode:
          flowMode !== "direct_redirect" ? incentiveCode.trim() || null : null,
        isActive: true,
        taps: 0,
        verifiedTaps: 0,
        identitiesCaptured: 0,
        conversions: 0,
        attributedRevenueMxn: 0,
        staffCommissionMxn: 0,
      };
      setRows((prev) => [newRow, ...prev]);
      setLastCreatedUrl(`${idOrigin}/t/${code}`);
      setTagCode("");
      setStaffName("");
      return;
    }

    setCreating(true);
    try {
      const response = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: initialSnapshot.org.id,
          store_id: storeId,
          tag_code: tagCode.trim() || undefined,
          staff_name: staffName.trim() || undefined,
          flow_mode: flowMode,
          destination_url: destinationUrl.trim(),
          whatsapp_number:
            flowMode === "incentive_whatsapp" ? whatsappNumber.trim() : undefined,
          incentive_title:
            flowMode !== "direct_redirect" ? incentiveTitle.trim() : undefined,
          incentive_code:
            flowMode !== "direct_redirect" ? incentiveCode.trim() : undefined,
          enable_dynamic_signature: enableSignature,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        nfc_url?: string;
        tag?: {
          id: string;
          tag_code: string;
          store_id: string;
          staff_name: string | null;
          flow_mode: FlowMode;
          destination_url: string;
          whatsapp_number: string | null;
          incentive_title: string | null;
          incentive_code: string | null;
          is_active: boolean;
        };
      };

      if (!response.ok || !payload.tag) {
        setCreateError(payload.error ?? "No se pudo crear la tarjeta NFC.");
        return;
      }

      const created = payload.tag;
      setRows((prev) => [
        {
          tagId: created.id,
          tagCode: created.tag_code,
          storeId: created.store_id,
          storeName: selectedStore?.name ?? "Sucursal",
          storeCity: selectedStore?.city ?? null,
          staffName: created.staff_name,
          flowMode: created.flow_mode,
          destinationUrl: created.destination_url,
          whatsappNumber: created.whatsapp_number,
          incentiveTitle: created.incentive_title,
          incentiveCode: created.incentive_code,
          isActive: created.is_active,
          taps: 0,
          verifiedTaps: 0,
          identitiesCaptured: 0,
          conversions: 0,
          attributedRevenueMxn: 0,
          staffCommissionMxn: 0,
        },
        ...prev,
      ]);
      setLastCreatedUrl(payload.nfc_url ?? `${idOrigin}/t/${created.tag_code}`);
      setTagCode("");
      setStaffName("");
    } catch {
      setCreateError("Error de red al guardar la tarjeta NFC.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTag) return;
    setEditError(null);
    const targetStore = stores.find((s) => s.id === editStoreId);

    const applyLocalUpdate = () => {
      setRows((prev) =>
        prev.map((r) =>
          r.tagId === editingTag.tagId
            ? {
                ...r,
                storeId: editStoreId,
                storeName: targetStore?.name ?? r.storeName,
                storeCity: targetStore?.city ?? r.storeCity,
                staffName: editStaffName.trim() || null,
                flowMode: editFlowMode,
                destinationUrl: editDestinationUrl.trim(),
                whatsappNumber:
                  editFlowMode === "incentive_whatsapp"
                    ? editWhatsappNumber.trim() || null
                    : null,
                incentiveTitle:
                  editFlowMode !== "direct_redirect"
                    ? editIncentiveTitle.trim() || null
                    : null,
                incentiveCode:
                  editFlowMode !== "direct_redirect"
                    ? editIncentiveCode.trim() || null
                    : null,
                isActive: editIsActive,
              }
            : r
        )
      );
      setEditingTag(null);
    };

    if (initialSnapshot.mode === "demo") {
      applyLocalUpdate();
      return;
    }

    setSavingEdit(true);
    try {
      const response = await fetch(`/api/tags/${editingTag.tagId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store_id: editStoreId,
          staff_name: editStaffName.trim() || null,
          flow_mode: editFlowMode,
          destination_url: editDestinationUrl.trim(),
          whatsapp_number:
            editFlowMode === "incentive_whatsapp"
              ? editWhatsappNumber.trim() || null
              : null,
          incentive_title:
            editFlowMode !== "direct_redirect"
              ? editIncentiveTitle.trim() || null
              : null,
          incentive_code:
            editFlowMode !== "direct_redirect"
              ? editIncentiveCode.trim() || null
              : null,
          is_active: editIsActive,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setEditError(payload.error ?? "No se pudo actualizar la tarjeta.");
        return;
      }
      applyLocalUpdate();
    } catch {
      setEditError("Error de red al guardar los cambios.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(row: TagPerformanceRow) {
    setOpenMenuId(null);
    const nextState = !row.isActive;
    if (initialSnapshot.mode === "demo") {
      setRows((prev) =>
        prev.map((r) =>
          r.tagId === row.tagId ? { ...r, isActive: nextState } : r
        )
      );
      return;
    }

    const res = await fetch(`/api/tags/${row.tagId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: nextState }),
    });
    if (res.ok) {
      setRows((prev) =>
        prev.map((r) =>
          r.tagId === row.tagId ? { ...r, isActive: nextState } : r
        )
      );
    }
  }

  async function handleDeleteTag(target: TagPerformanceRow) {
    setOpenMenuId(null);
    if (
      !window.confirm(
        `¿Eliminar la tarjeta ${target.tagCode}? Los chips físicos grabados con este código dejarán de resolver.`
      )
    ) {
      return;
    }

    if (initialSnapshot.mode === "demo") {
      setRows((prev) => prev.filter((r) => r.tagId !== target.tagId));
      setEditingTag(null);
      return;
    }

    setDeletingTag(true);
    try {
      const response = await fetch(`/api/tags/${target.tagId}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setRows((prev) => prev.filter((r) => r.tagId !== target.tagId));
        setEditingTag(null);
      }
    } finally {
      setDeletingTag(false);
    }
  }

  async function handleCreateStore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newStoreName.trim()) return;
    setStoreError(null);

    if (initialSnapshot.mode === "demo") {
      const created: DashboardStoreOption = {
        id: `demo-store-${Date.now()}`,
        name: newStoreName.trim(),
        city: newStoreCity.trim() || null,
      };
      setStores((prev) => [...prev, created]);
      setStoreId(created.id);
      setNewStoreName("");
      return;
    }

    setCreatingStore(true);
    try {
      const response = await fetch("/api/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: initialSnapshot.org.id,
          name: newStoreName.trim(),
          city: newStoreCity.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        store?: DashboardStoreOption;
      };
      if (!response.ok || !payload.store) {
        setStoreError(payload.error ?? "No se pudo crear la sucursal.");
        return;
      }
      setStores((prev) => [...prev, payload.store!]);
      setStoreId(payload.store.id);
      setNewStoreName("");
    } catch {
      setStoreError("Error de red al crear sucursal.");
    } finally {
      setCreatingStore(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#F4F4F5]">
      <div className="sticky top-0 z-40">
        <DemoSwitcherBanner
          userEmail={initialSnapshot.userEmail}
          currentPlan={initialSnapshot.org.planTier}
          orgId={initialSnapshot.org.id}
        />
      </div>
      <div className="p-2.5 sm:p-3">
        <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-[1600px] flex-col gap-3 lg:flex-row">
        {/* Floating Dark Sidebar — $ chads dev (Shopify Dev Console style) */}
        <aside className="flex w-full shrink-0 flex-col justify-between rounded-2xl border border-[#232327] bg-[#141416] p-3 lg:w-60">
          <div className="space-y-4">
            {/* Brand Header */}
            <div className="flex items-center justify-between px-2 py-1">
              <div className="flex items-center gap-2">
                <ChadsLogo variant="mark" size="md" tone="dark" />
                <span className="font-mono text-sm font-semibold tracking-tight text-white">
                  <span className="text-chads-accent">$</span> chads dev
                </span>
              </div>
              <span className="rounded bg-[#1E1E22] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                NFC
              </span>
            </div>

            {/* Navigation */}
            <nav className="flex gap-1 overflow-x-auto lg:flex-col">
              <Link
                href="/dashboard"
                className="flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-[#1E1E22] hover:text-zinc-100"
              >
                <Home className="h-4 w-4" />
                Inicio (Portal)
              </Link>

              <button
                type="button"
                onClick={() => setActiveTab("cards")}
                className={
                  activeTab === "cards"
                    ? "flex shrink-0 items-center gap-2.5 rounded-lg bg-[#232328] px-2.5 py-2 text-xs font-semibold text-white"
                    : "flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-[#1E1E22] hover:text-zinc-100"
                }
              >
                <Nfc
                  className={
                    activeTab === "cards"
                      ? "h-4 w-4 text-chads-accent"
                      : "h-4 w-4"
                  }
                />
                Tarjetas NFC
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("logs")}
                className={
                  activeTab === "logs"
                    ? "flex shrink-0 items-center justify-between gap-2 rounded-lg bg-[#232328] px-2.5 py-2 text-xs font-semibold text-white"
                    : "flex shrink-0 items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-[#1E1E22] hover:text-zinc-100"
                }
              >
                <span className="flex items-center gap-2.5">
                  <Activity
                    className={
                      activeTab === "logs"
                        ? "h-4 w-4 text-chads-accent"
                        : "h-4 w-4"
                    }
                  />
                  Logs de lecturas
                </span>
                <span className="rounded bg-[#1B1B20] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                  {taps.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("stores")}
                className={
                  activeTab === "stores"
                    ? "flex shrink-0 items-center gap-2.5 rounded-lg bg-[#232328] px-2.5 py-2 text-xs font-semibold text-white"
                    : "flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-[#1E1E22] hover:text-zinc-100"
                }
              >
                <Store
                  className={
                    activeTab === "stores"
                      ? "h-4 w-4 text-chads-accent"
                      : "h-4 w-4"
                  }
                />
                Sucursales
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("developers")}
                className={
                  activeTab === "developers"
                    ? "flex shrink-0 items-center gap-2.5 rounded-lg bg-[#232328] px-2.5 py-2 text-xs font-semibold text-white"
                    : "flex shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-400 transition-colors hover:bg-[#1E1E22] hover:text-zinc-100"
                }
              >
                <Code2
                  className={
                    activeTab === "developers"
                      ? "h-4 w-4 text-chads-accent"
                      : "h-4 w-4"
                  }
                />
                Pixel &amp; API
              </button>
            </nav>
          </div>

          {/* Bottom Pinned Links (matching Image 2 bottom-left) */}
          <div className="mt-4 hidden space-y-1 border-t border-[#232327] pt-3 lg:block">
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-zinc-400 transition-colors hover:bg-[#1E1E22] hover:text-zinc-100"
            >
              <Settings className="h-4 w-4" />
              Configuración de la org
            </Link>
            <div className="flex items-center justify-between rounded-lg px-2.5 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#27272A] font-mono text-[10px] font-semibold text-zinc-200">
                  {orgInitials}
                </span>
                <span className="truncate text-xs font-medium text-zinc-300">
                  {initialSnapshot.org.name}
                </span>
              </div>
              <Terminal className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            </div>
          </div>
        </aside>

        {/* Main Floating Dark Workspace */}
        <section className="flex-1 rounded-2xl border border-[#232327] bg-[#141416] px-5 py-6 sm:px-7">
          {activeTab === "cards" ? (
            <div className="space-y-5">
              {/* Top Heading Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">
                    Tarjetas NFC
                  </h1>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Configura chips físicos, flujos de captura y atribución dinámica sin regrabar hardware.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLastCreatedUrl(null);
                    setCreateError(null);
                    setShowCreateModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-chads-accent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#FF8124]"
                >
                  <Plus className="h-4 w-4" />
                  Nueva tarjeta NFC
                </button>
              </div>

              {/* Full-Width Search Input (exact Shopify Dev style) */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar tarjetas NFC por código, sucursal, cajero o URL destino..."
                    className="w-full rounded-xl border border-[#2A2A2F] bg-[#1A1A1E] py-2.5 pl-10 pr-4 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "all", label: `Todas (${rows.length})` },
                        { id: "incentive_whatsapp", label: "WhatsApp Bridge" },
                        { id: "incentive_form", label: "Form Incentivo" },
                        { id: "direct_redirect", label: "Redirect Directo" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFlowFilter(item.id)}
                        className={
                          flowFilter === item.id
                            ? "rounded-lg bg-[#27272C] px-2.5 py-1 text-[11px] font-medium text-white"
                            : "rounded-lg px-2.5 py-1 text-[11px] text-zinc-400 hover:bg-[#1E1E22] hover:text-zinc-200"
                        }
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <span className="font-mono text-[11px] text-zinc-500">
                    Endpoint: {initialSnapshot.idDomain}/t/[tag_code]
                  </span>
                </div>
              </div>

              {/* High-Density Shopify Dev Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#232327] text-[11px] font-medium text-zinc-400">
                      <th className="py-2.5 pr-4 font-medium">Nombre</th>
                      <th className="px-3 py-2.5 font-medium">Flujo</th>
                      <th className="px-3 py-2.5 font-medium">Estado</th>
                      <th className="px-3 py-2.5 font-medium">Sucursal / Cajero</th>
                      <th className="px-3 py-2.5 font-medium">Rendimiento</th>
                      <th className="py-2.5 pl-3 text-right font-medium">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F1F23] text-xs">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center font-mono text-xs text-zinc-500"
                        >
                          No se encontraron tarjetas NFC con ese filtro.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => {
                        const nfcUrl = `${idOrigin}/t/${row.tagCode}`;
                        const flowInfo = FLOW_META[row.flowMode];
                        const FlowIcon = flowInfo.icon;
                        const isMenuOpen = openMenuId === row.tagId;
                        const isCopied = copiedId === row.tagId;

                        return (
                          <tr
                            key={row.tagId}
                            className="group transition-colors hover:bg-[#1A1A1E]"
                          >
                            {/* Name + Monogram Avatar + URL */}
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-3">
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-bold ${getAvatarTone(row.tagCode)}`}
                                >
                                  {getTagMonogram(row.tagCode, row.storeName)}
                                </span>
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-semibold text-zinc-100">
                                    {row.tagCode}
                                  </p>
                                  <p className="truncate font-mono text-[11px] text-zinc-500">
                                    {initialSnapshot.idDomain}/t/{row.tagCode}
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* Flow Mode */}
                            <td className="px-3 py-3 text-zinc-300">
                              <span className="inline-flex items-center gap-1.5 text-xs">
                                <FlowIcon className="h-3.5 w-3.5 text-zinc-400" />
                                {flowInfo.label}
                              </span>
                            </td>

                            {/* Status Dot Pill (matching Image 2 `• En desarrollo`) */}
                            <td className="px-3 py-3">
                              {row.isActive ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#142538] px-2.5 py-0.5 text-[11px] font-medium text-[#60A5FA]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#60A5FA]" />
                                  Activo
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#242429] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
                                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                                  Pausado
                                </span>
                              )}
                            </td>

                            {/* Store / Staff */}
                            <td className="px-3 py-3">
                              <p className="text-xs text-zinc-200">
                                {row.storeName}
                              </p>
                              <p className="text-[11px] text-zinc-500">
                                {row.staffName ?? "Sin cajero asignado"}
                              </p>
                            </td>

                            {/* Metrics */}
                            <td className="px-3 py-3 font-mono text-[11px] text-zinc-300">
                              <span>{row.taps} taps</span>
                              <span className="mx-1.5 text-zinc-600">·</span>
                              <span className="text-zinc-100">
                                {formatMxn(row.attributedRevenueMxn)}
                              </span>
                            </td>

                            {/* Actions: Quick Copy + Three-dot menu */}
                            <td className="relative py-3 pl-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => copyText(row.tagId, nfcUrl)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#2A2A2F] bg-[#1A1A1E] px-2 py-1 font-mono text-[11px] text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check className="h-3 w-3 text-chads-accent" />
                                      Copiada
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      URL
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenMenuId(isMenuOpen ? null : row.tagId)
                                  }
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#2A2A2F] bg-[#1A1A1E] text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white"
                                  aria-label="Más acciones"
                                >
                                  <MoreVertical className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              {isMenuOpen ? (
                                <div className="absolute right-0 top-11 z-30 w-44 rounded-xl border border-[#2C2C32] bg-[#1C1C20] p-1.5 text-left shadow-2xl">
                                  <button
                                    type="button"
                                    onClick={() => openEdit(row)}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-[#27272D]"
                                  >
                                    <Pencil className="h-3.5 w-3.5 text-zinc-400" />
                                    Editar tarjeta
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(row)}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-[#27272D]"
                                  >
                                    <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" />
                                    {row.isActive ? "Pausar tag" : "Activar tag"}
                                  </button>
                                  <a
                                    href={nfcUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={() => setOpenMenuId(null)}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-[#27272D]"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                                    Probar endpoint
                                  </a>
                                  <div className="my-1 border-t border-[#2A2A2F]" />
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTag(row)}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Eliminar
                                  </button>
                                </div>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {activeTab === "logs" ? (
            <div className="space-y-5">
              {/* Top Heading Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-white">
                    Logs de lecturas NFC
                  </h1>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Registro técnico auditable de cada tap físico, firma antifraude,
                    identity graph y atribución ({filteredLogs.length} de{" "}
                    {taps.length} eventos).
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRefreshLogs}
                    disabled={refreshingLogs}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2A2F] bg-[#1A1A1E] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        refreshingLogs ? "animate-spin" : ""
                      }`}
                    />
                    Actualizar
                  </button>
                  <button
                    type="button"
                    onClick={handleExportLogsCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-chads-accent px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-[#FF8124]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar CSV
                  </button>
                </div>
              </div>

              {/* Search + Tarjeta + Sucursal + Vendedor Filters */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Buscar por tarjeta, sucursal, vendedor, CHADS-XXXX, PID, contacto u orden..."
                    className="w-full rounded-xl border border-[#2A2A2F] bg-[#1A1A1E] py-2.5 pl-10 pr-4 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500 focus:outline-none"
                  />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <select
                    value={logTagFilter}
                    onChange={(e) => setLogTagFilter(e.target.value)}
                    aria-label="Filtrar log por tarjeta"
                    className="w-full rounded-lg border border-[#2A2A2F] bg-[#1A1A1E] px-3 py-2 text-xs text-zinc-200 focus:border-chads-accent focus:outline-none"
                  >
                    <option value="all">Todas las tarjetas</option>
                    {tagFilterOptions.map((code) => (
                      <option key={code} value={code}>
                        Tarjeta: {code}
                      </option>
                    ))}
                  </select>

                  <select
                    value={logStoreFilter}
                    onChange={(e) => setLogStoreFilter(e.target.value)}
                    aria-label="Filtrar log por sucursal"
                    className="w-full rounded-lg border border-[#2A2A2F] bg-[#1A1A1E] px-3 py-2 text-xs text-zinc-200 focus:border-chads-accent focus:outline-none"
                  >
                    <option value="all">Todas las sucursales</option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        Sucursal: {s.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={logStaffFilter}
                    onChange={(e) => setLogStaffFilter(e.target.value)}
                    aria-label="Filtrar log por vendedor"
                    className="w-full rounded-lg border border-[#2A2A2F] bg-[#1A1A1E] px-3 py-2 text-xs text-zinc-200 focus:border-chads-accent focus:outline-none"
                  >
                    <option value="all">Todos los vendedores</option>
                    {staffFilterOptions.map((staff) => (
                      <option key={staff} value={staff}>
                        Vendedor: {staff}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "all", label: "Todas" },
                      { id: "verified", label: "Chip verificado" },
                      { id: "identified", label: "Con identidad" },
                      { id: "converted", label: "Con venta atribuida" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setLogStatusFilter(pill.id)}
                      className={
                        logStatusFilter === pill.id
                          ? "rounded-lg bg-[#27272C] px-2.5 py-1 text-[11px] font-medium text-white"
                          : "rounded-lg px-2.5 py-1 text-[11px] text-zinc-400 hover:bg-[#1E1E22] hover:text-zinc-200"
                      }
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Technical Audit Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#232327] text-[11px] font-medium text-zinc-400">
                      <th className="py-2.5 pr-3 font-medium">Fecha / Hora</th>
                      <th className="px-3 py-2.5 font-medium">Tarjeta / Claim</th>
                      <th className="px-3 py-2.5 font-medium">Sucursal / Vendedor</th>
                      <th className="px-3 py-2.5 font-medium">Chip / OS</th>
                      <th className="px-3 py-2.5 font-medium">Identidad / PID</th>
                      <th className="py-2.5 pl-3 text-right font-medium">Atribución</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F1F23] text-xs">
                    {filteredLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center font-mono text-xs text-zinc-500"
                        >
                          Sin lecturas NFC para los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((tap) => (
                        <tr
                          key={tap.tapId}
                          className="transition-colors hover:bg-[#1A1A1E]"
                        >
                          <td className="whitespace-nowrap py-3 pr-3 font-mono text-[11px] text-zinc-400">
                            {formatLogTimestamp(tap.createdAt)}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold ${getAvatarTone(tap.tagCode)}`}
                              >
                                {getTagMonogram(tap.tagCode, tap.storeName)}
                              </span>
                              <div>
                                <p className="font-mono text-xs font-semibold text-zinc-100">
                                  {tap.tagCode}
                                </p>
                                <p className="font-mono text-[10px] text-zinc-500">
                                  {tap.claimCode ?? "redirect directo"}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <p className="text-xs text-zinc-200">{tap.storeName}</p>
                            <p className="text-[11px] text-zinc-500">
                              {tap.staffName ?? "Sin vendedor"}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {tap.isVerifiedTap ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#122B22] px-2 py-0.5 font-mono text-[10px] font-medium text-[#34D399]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                                Verificado
                                {tap.chipCounter !== null
                                  ? ` #${tap.chipCounter}`
                                  : ""}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#242429] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                                Estático
                              </span>
                            )}
                            <p className="mt-1 font-mono text-[10px] uppercase text-zinc-500">
                              {tap.deviceOs}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {tap.identitySource ? (
                              <div>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#142538] px-2 py-0.5 font-mono text-[10px] text-[#60A5FA]">
                                  {tap.identitySource}
                                </span>
                                <p className="mt-1 font-mono text-[11px] text-zinc-200">
                                  {tap.identityContact ?? tap.chadsPid.slice(0, 8)}
                                </p>
                              </div>
                            ) : (
                              <div>
                                <span className="font-mono text-[10px] text-zinc-500">
                                  anónimo
                                </span>
                                <p className="font-mono text-[10px] text-zinc-600">
                                  pid:{tap.chadsPid.slice(0, 8)}…
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            {tap.attributedTotalMxn !== null ? (
                              <div>
                                <p className="font-mono text-xs font-semibold text-chads-accent">
                                  {formatMxn(tap.attributedTotalMxn)}
                                </p>
                                <p className="font-mono text-[10px] text-zinc-500">
                                  {tap.attributedPlatform} · {tap.attributedOrderId}
                                </p>
                              </div>
                            ) : (
                              <span className="font-mono text-xs text-zinc-600">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {activeTab === "stores" ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">
                  Sucursales físicas
                </h1>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Administra tus puntos de venta donde viven tus tags NFC.
                </p>
              </div>

              <form
                onSubmit={handleCreateStore}
                className="flex flex-wrap items-end gap-3 rounded-xl border border-[#242429] bg-[#1A1A1E] p-4"
              >
                <div className="min-w-[200px] flex-1">
                  <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                    Nombre de sucursal
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Flagship Condesa"
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    className="w-full rounded-lg border border-[#2C2C32] bg-[#141416] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-chads-accent focus:outline-none"
                  />
                </div>
                <div className="w-40">
                  <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={newStoreCity}
                    onChange={(e) => setNewStoreCity(e.target.value)}
                    className="w-full rounded-lg border border-[#2C2C32] bg-[#141416] px-3 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingStore}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-black hover:bg-[#FF8124] disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {creatingStore ? "Guardando..." : "Agregar sucursal"}
                </button>
                {storeError ? (
                  <p className="w-full text-xs text-red-400">{storeError}</p>
                ) : null}
              </form>

              <div className="divide-y divide-[#1F1F23] rounded-xl border border-[#232327]">
                {stores.map((s) => {
                  const tagCount = rows.filter((r) => r.storeId === s.id).length;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between px-4 py-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-md font-mono text-[11px] font-bold ${getAvatarTone(s.name)}`}
                        >
                          {s.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-zinc-100">
                            {s.name}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-500">
                            {s.city ?? "México"} · {s.id}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-[#1E1E24] px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
                        {tagCount} {tagCount === 1 ? "tarjeta" : "tarjetas"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {activeTab === "developers" ? (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-semibold tracking-tight text-white">
                  Pixel, Webhooks &amp; Firma Antifraude NFC
                </h1>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Snippets técnicos listos para Tiendanube, Shopify y chips NTAG 424 DNA.
                </p>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-[#242429] bg-[#1A1A1E] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-xs text-zinc-300">
                      1. Script de Tienda Online (chads-pixel.js)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText("dev-pixel", pixelSnippet)}
                      className="font-mono text-xs text-chads-accent hover:underline"
                    >
                      {copiedId === "dev-pixel" ? "Copiado" : "Copiar"}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-[#27272C] bg-[#0E0E10] p-3 font-mono text-xs text-zinc-200">
                    {pixelSnippet}
                  </pre>
                </div>

                <div className="rounded-xl border border-[#242429] bg-[#1A1A1E] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-xs text-zinc-300">
                      2. Webhook de Órdenes Pagadas
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText("dev-webhook", webhookEndpoint)}
                      className="font-mono text-xs text-chads-accent hover:underline"
                    >
                      {copiedId === "dev-webhook" ? "Copiado" : "Copiar"}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-[#27272C] bg-[#0E0E10] p-3 font-mono text-xs text-zinc-200">
                    {webhookEndpoint}
                  </pre>
                  <p className="mt-2 text-[11px] text-zinc-500">
                    Gestiona tu secreto HMAC y dispara pruebas firmadas desde{" "}
                    <Link
                      href="/dashboard/settings"
                      className="text-chads-accent hover:underline"
                    >
                      Configuración de la organización →
                    </Link>
                  </p>
                </div>

                <div className="rounded-xl border border-[#242429] bg-[#1A1A1E] p-4">
                  <span className="font-mono text-xs text-zinc-300">
                    3. Formato URL con firma antifraude dinámica
                  </span>
                  <pre className="mt-2 overflow-x-auto rounded-lg border border-[#27272C] bg-[#0E0E10] p-3 font-mono text-xs text-zinc-300">
                    {`${idOrigin}/t/CHD-1001?ctr=<contador>&sig=<hmac_sha256_hex>`}
                  </pre>
                  <p className="mt-2 text-[11px] text-zinc-500">
                    Payload firmado: <code className="text-zinc-300">{`HMAC-SHA256(signing_secret, "TAG_CODE:ctr")`}</code> con validación monotónica anti-replay.
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Create NFC Card Modal */}
      {showCreateModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#2A2A30] bg-[#161619] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#25252A] pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-chads-accent">
                  $ chads cards:create
                </p>
                <p className="text-xs text-zinc-400">
                  Genera una nueva tarjeta NFC y obtén su URL para grabar el chip.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#232328] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTag} className="space-y-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                  Sucursal
                </label>
                <select
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.city ? ` (${s.city})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                    Código (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="CHD-1042"
                    value={tagCode}
                    onChange={(e) => setTagCode(e.target.value)}
                    className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-600 focus:border-chads-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                    Vendedor / Cajero
                  </label>
                  <input
                    type="text"
                    placeholder="Ana López"
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-chads-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                  Modo de Flujo
                </label>
                <select
                  value={flowMode}
                  onChange={(e) => setFlowMode(e.target.value as FlowMode)}
                  className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                >
                  <option value="incentive_whatsapp">
                    incentive_whatsapp (Micro-landing + WhatsApp Bridge)
                  </option>
                  <option value="incentive_form">
                    incentive_form (Micro-landing + Cupón inmediato)
                  </option>
                  <option value="direct_redirect">
                    direct_redirect (Redirect directo con UTMs + PID)
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                  URL Tienda Online
                </label>
                <input
                  type="url"
                  required
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 font-mono text-xs text-white focus:border-chads-accent focus:outline-none"
                />
              </div>

              {flowMode !== "direct_redirect" ? (
                <>
                  <div>
                    <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                      Título del Incentivo
                    </label>
                    <input
                      type="text"
                      value={incentiveTitle}
                      onChange={(e) => setIncentiveTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                        Cupón
                      </label>
                      <input
                        type="text"
                        value={incentiveCode}
                        onChange={(e) => setIncentiveCode(e.target.value)}
                        className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 font-mono text-xs text-white focus:border-chads-accent focus:outline-none"
                      />
                    </div>
                    {flowMode === "incentive_whatsapp" ? (
                      <div>
                        <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                          WhatsApp Marca
                        </label>
                        <input
                          type="tel"
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value)}
                          className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 font-mono text-xs text-white focus:border-chads-accent focus:outline-none"
                        />
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}

              <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-zinc-400">
                <input
                  type="checkbox"
                  checked={enableSignature}
                  onChange={(e) => setEnableSignature(e.target.checked)}
                  className="h-4 w-4 accent-chads-accent"
                />
                Habilitar firma antifraude dinámica (?ctr=&amp;sig=)
              </label>

              {createError ? (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {createError}
                </p>
              ) : null}

              {lastCreatedUrl ? (
                <div className="rounded-xl border border-chads-accent/50 bg-[#0F0F12] p-3">
                  <p className="font-mono text-[11px] font-semibold text-chads-accent">
                    Tarjeta lista para grabar:
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-white">
                    {lastCreatedUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText("new-url", lastCreatedUrl)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-chads-accent px-2.5 py-1 font-mono text-[11px] font-semibold text-black"
                  >
                    {copiedId === "new-url" ? "Copiada" : "Copiar URL"}
                  </button>
                </div>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-[#2B2B31] px-3 py-2 text-xs text-zinc-400 hover:text-white"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-black hover:bg-[#FF8124] disabled:opacity-60"
                >
                  {creating ? "Creando..." : "Crear tarjeta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit NFC Card Modal */}
      {editingTag ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#2A2A30] bg-[#161619] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-[#25252A] pb-3">
              <div>
                <p className="font-mono text-xs font-semibold text-chads-accent">
                  Editar · {editingTag.tagCode}
                </p>
                <p className="text-xs text-zinc-400">
                  Los cambios aplican al instante sin regrabar el chip físico.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTag(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#232328] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                    Sucursal
                  </label>
                  <select
                    value={editStoreId}
                    onChange={(e) => setEditStoreId(e.target.value)}
                    className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                    Cajero / Vendedor
                  </label>
                  <input
                    type="text"
                    value={editStaffName}
                    onChange={(e) => setEditStaffName(e.target.value)}
                    className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                  Modo de Flujo
                </label>
                <select
                  value={editFlowMode}
                  onChange={(e) => setEditFlowMode(e.target.value as FlowMode)}
                  className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                >
                  <option value="incentive_whatsapp">WhatsApp Bridge</option>
                  <option value="incentive_form">Form Incentivo</option>
                  <option value="direct_redirect">Redirect Directo</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                  URL Tienda Online
                </label>
                <input
                  type="url"
                  required
                  value={editDestinationUrl}
                  onChange={(e) => setEditDestinationUrl(e.target.value)}
                  className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 font-mono text-xs text-white focus:border-chads-accent focus:outline-none"
                />
              </div>

              {editFlowMode !== "direct_redirect" ? (
                <>
                  <div>
                    <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                      Título del Incentivo
                    </label>
                    <input
                      type="text"
                      value={editIncentiveTitle}
                      onChange={(e) => setEditIncentiveTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 text-xs text-white focus:border-chads-accent focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                        Cupón
                      </label>
                      <input
                        type="text"
                        value={editIncentiveCode}
                        onChange={(e) => setEditIncentiveCode(e.target.value)}
                        className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 font-mono text-xs text-white focus:border-chads-accent focus:outline-none"
                      />
                    </div>
                    {editFlowMode === "incentive_whatsapp" ? (
                      <div>
                        <label className="mb-1 block font-mono text-[11px] text-zinc-400">
                          WhatsApp Marca
                        </label>
                        <input
                          type="tel"
                          value={editWhatsappNumber}
                          onChange={(e) => setEditWhatsappNumber(e.target.value)}
                          className="w-full rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-2.5 py-2 font-mono text-xs text-white focus:border-chads-accent focus:outline-none"
                        />
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#2B2B31] bg-[#0F0F12] px-3 py-2 text-xs">
                <span className="text-zinc-200">Tarjeta activa en mostrador</span>
                <input
                  type="checkbox"
                  checked={editIsActive}
                  onChange={(e) => setEditIsActive(e.target.checked)}
                  className="h-4 w-4 accent-chads-accent"
                />
              </label>

              {editError ? (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {editError}
                </p>
              ) : null}

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleDeleteTag(editingTag)}
                  disabled={deletingTag}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-300 hover:bg-red-500/20 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingTag ? "..." : "Eliminar"}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTag(null)}
                    className="rounded-lg border border-[#2B2B31] px-3 py-2 text-xs text-zinc-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="rounded-lg bg-chads-accent px-4 py-2 text-xs font-semibold text-black hover:bg-[#FF8124] disabled:opacity-60"
                  >
                    {savingEdit ? "Guardando..." : "Guardar cambios"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
      </div>
    </div>
  );
}
