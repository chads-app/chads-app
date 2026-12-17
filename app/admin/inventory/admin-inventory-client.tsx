"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  Ban,
  Check,
  Copy,
  Download,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import { sanitizeCsvCell } from "@/lib/security/sanitize";
import type {
  NfcCardFinish,
  NfcDeviceType,
  NfcFactoryInventoryRow,
  NfcFactoryInventoryStatus,
} from "@/lib/types/database";

const DEVICE_LABELS: Record<NfcDeviceType, string> = {
  card: "Tarjeta",
  keychain: "Llavero",
  sticker: "Sticker",
  totem: "Tótem",
  service: "Servicio",
};

const FINISH_LABELS: Record<NfcCardFinish, string> = {
  matte_black: "Negro Mate",
  chads_orange: "Naranja Chads",
  frost_white: "Blanco Frost",
};

export function AdminInventoryClient({
  initialItems,
  userEmail,
  idDomain,
}: {
  initialItems: NfcFactoryInventoryRow[];
  userEmail: string;
  idDomain: string;
}) {
  const [items, setItems] = useState<NfcFactoryInventoryRow[]>(initialItems);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | NfcFactoryInventoryStatus
  >("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Batch generator modal
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [quantity, setQuantity] = useState(10);
  const [batchLabel, setBatchLabel] = useState(
    `LOTE-${new Date().toISOString().slice(0, 10)}`
  );
  const [deviceType, setDeviceType] = useState<NfcDeviceType>("card");
  const [cardFinish, setCardFinish] = useState<NfcCardFinish>("matte_black");
  const [planTier, setPlanTier] = useState<"solo" | "teams" | "omni">("solo");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }

  const counts = useMemo(() => {
    let unclaimed = 0;
    let claimed = 0;
    let revoked = 0;
    for (const item of items) {
      if (item.status === "unclaimed") unclaimed += 1;
      else if (item.status === "claimed") claimed += 1;
      else if (item.status === "revoked") revoked += 1;
    }
    return { total: items.length, unclaimed, claimed, revoked };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.tag_code.toLowerCase().includes(q) ||
        item.activation_pin.toLowerCase().includes(q) ||
        item.batch_label.toLowerCase().includes(q) ||
        item.plan_tier.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  async function handleCopyUrl(item: NfcFactoryInventoryRow) {
    const url = `https://${idDomain}/t/${item.tag_code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }

  async function handleCreateBatch(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFormError(null);

    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity,
          batch_label: batchLabel,
          device_type: deviceType,
          card_finish: cardFinish,
          plan_tier: planTier,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        items?: NfcFactoryInventoryRow[];
        error?: string;
      };
      if (!res.ok || !payload.items) {
        setFormError(payload.error ?? "No se pudo generar el lote.");
        return;
      }

      setItems((prev) => [...payload.items!, ...prev]);
      setShowBatchModal(false);
      flash(`Lote creado: ${payload.items.length} tarjetas listas para grabar.`);
    } catch {
      setFormError("Error de conexión al generar el lote.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleRevoke(item: NfcFactoryInventoryRow) {
    const nextStatus: NfcFactoryInventoryStatus =
      item.status === "revoked"
        ? item.claimed_org_id
          ? "claimed"
          : "unclaimed"
        : "revoked";

    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, status: nextStatus }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      item?: NfcFactoryInventoryRow;
    };
    if (res.ok && payload.item) {
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? payload.item! : row))
      );
      flash(
        nextStatus === "revoked"
          ? `Tarjeta ${item.tag_code} revocada y bloqueada.`
          : `Tarjeta ${item.tag_code} reactivada.`
      );
    }
  }

  function handleExportCsv() {
    const headers = [
      "tag_code",
      "nfc_url",
      "activation_pin",
      "batch_label",
      "device_type",
      "card_finish",
      "plan_tier",
      "status",
    ];
    const rows = [
      headers.join(","),
      ...filtered.map((item) =>
        [
          item.tag_code,
          `https://${idDomain}/t/${item.tag_code}`,
          item.activation_pin,
          item.batch_label,
          item.device_type,
          item.card_finish,
          item.plan_tier,
          item.status,
        ]
          .map(sanitizeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chads-nfc-factory-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <PolarisShell
      activeNav="admin-inventory"
      orgName="Chads Back Office"
      orgSlug="chads-ops"
      planTier="omni"
      userEmail={userEmail}
      mode="live"
      headerTitle="Inventario NFC"
    >
      <div className="space-y-4">
        {toast ? (
          <div className="fixed bottom-20 right-5 z-[90] inline-flex items-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-xs font-bold text-white shadow-xl">
            <Check className="h-4 w-4 text-[#FF5500]" />
            {toast}
          </div>
        ) : null}

        {/* Row 1: Eyebrow + H1 + 2 Right Buttons */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Fábrica Chads · {counts.total} seriales emitidos
            </p>
            <h1 className="mt-0.5 text-[26px] font-black tracking-[-0.025em] text-[#111111]">
              Inventario NFC
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              CSV grabador
            </button>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowBatchModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
            >
              <Plus className="h-3.5 w-3.5" />
              Generar lote
            </button>
          </div>
        </div>

        {/* Row 2: Search Bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar serial (SOLO-...), PIN de activación o lote..."
            className="w-full rounded-xl border border-slate-200/90 bg-white py-2.5 pl-10 pr-4 text-[13px] text-[#111111] shadow-2xs placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
          />
        </div>

        {/* Row 3: Clickable 4-Card KPI Strip */}
        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {(
            [
              {
                key: "all",
                label: "Seriales totales",
                count: counts.total,
                dot: "bg-[#FF5500]",
              },
              {
                key: "unclaimed",
                label: "Disponibles",
                count: counts.unclaimed,
                dot: "bg-sky-500",
              },
              {
                key: "claimed",
                label: "Activadas",
                count: counts.claimed,
                dot: "bg-emerald-500",
              },
              {
                key: "revoked",
                label: "Revocadas",
                count: counts.revoked,
                dot: "bg-rose-500",
              },
            ] as const
          ).map((kpi) => {
            const active = statusFilter === kpi.key;
            return (
              <button
                key={kpi.key}
                type="button"
                onClick={() => setStatusFilter(kpi.key)}
                className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                  active
                    ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                    active ? "text-[#FF5500]" : "text-slate-500"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${kpi.dot}`} />
                  {kpi.label}
                </p>
                <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                  {kpi.count.toLocaleString("es-MX")}
                </p>
              </button>
            );
          })}
        </section>

        {/* Row 4: Clean Inventory Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-white text-[11px] font-semibold text-slate-400">
                  <th className="px-5 py-3.5">Serial</th>
                  <th className="px-4 py-3.5">PIN activación</th>
                  <th className="px-4 py-3.5">Lote</th>
                  <th className="px-4 py-3.5">Formato / Plan</th>
                  <th className="px-4 py-3.5">Estatus</th>
                  <th className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-xs text-slate-400"
                    >
                      Aún no hay seriales en esta vista. Haz clic en &quot;+
                      Generar lote&quot; para emitir tarjetas oficiales.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#111111]">
                        {item.tag_code}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-black tracking-widest text-[#111111]">
                          {item.activation_pin}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {item.batch_label}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {DEVICE_LABELS[item.device_type]} ·{" "}
                        {FINISH_LABELS[item.card_finish]} ·{" "}
                        <span className="font-bold uppercase text-[#111111]">
                          {item.plan_tier}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {item.status === "claimed" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Activada
                          </span>
                        ) : item.status === "revoked" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200/80">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            Revocada
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 ring-1 ring-sky-200/80">
                            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                            Disponible
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#111111] hover:border-slate-300 hover:bg-slate-50"
                            title="Copiar URL para grabar en el chip NFC"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                Copiada
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3 text-slate-400" />
                                URL chip
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleRevoke(item)}
                            className={`rounded-lg border p-1.5 transition-colors ${
                              item.status === "revoked"
                                ? "border-slate-200 text-emerald-600 hover:bg-emerald-50"
                                : "border-slate-200 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            }`}
                            title={
                              item.status === "revoked"
                                ? "Reactivar tarjeta"
                                : "Revocar tarjeta"
                            }
                          >
                            {item.status === "revoked" ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <Ban className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Modal: Generate Factory Batch */}
      {showBatchModal ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
          onClick={() => setShowBatchModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#111111]">
                Generar lote de fábrica
              </h2>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBatch} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    Cantidad (1–200)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    Etiqueta de lote
                  </label>
                  <input
                    type="text"
                    value={batchLabel}
                    onChange={(e) => setBatchLabel(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    Formato
                  </label>
                  <select
                    value={deviceType}
                    onChange={(e) =>
                      setDeviceType(e.target.value as NfcDeviceType)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  >
                    <option value="card">Tarjeta</option>
                    <option value="keychain">Llavero</option>
                    <option value="sticker">Sticker</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    Acabado
                  </label>
                  <select
                    value={cardFinish}
                    onChange={(e) =>
                      setCardFinish(e.target.value as NfcCardFinish)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  >
                    <option value="matte_black">Negro Mate</option>
                    <option value="chads_orange">Naranja</option>
                    <option value="frost_white">Blanco</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111111]">
                    Plan
                  </label>
                  <select
                    value={planTier}
                    onChange={(e) =>
                      setPlanTier(e.target.value as "solo" | "teams" | "omni")
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                  >
                    <option value="solo">Solo</option>
                    <option value="teams">Teams</option>
                    <option value="omni">Omni</option>
                  </select>
                </div>
              </div>

              {formError ? (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Crear {quantity} seriales
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </PolarisShell>
  );
}
