"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Circle,
  Clock,
  Columns3,
  Download,
  FileText,
  List,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Nfc,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import {
  AiCrmQuickCaptureModal,
  AiLeadFollowupBox,
} from "@/components/ai-crm-assistant";
import { sanitizeCsvCell } from "@/lib/security/sanitize";
import type { PlanTier } from "@/lib/plans/entitlements";
import type {
  CrmActivityRow,
  CrmActivityType,
  CrmLeadRow,
  CrmLeadStage,
  ProfileBookingRow,
} from "@/lib/types/database";

interface CrmClientProps {
  org: {
    id: string;
    name: string;
    slug: string;
    planTier: PlanTier;
    brandColor: string;
  };
  userEmail: string | null;
  mode: "live" | "demo";
  unlocked: boolean;
  profileUrl: string;
  senderName: string;
  initialLeads: CrmLeadRow[];
  initialActivities?: CrmActivityRow[];
  initialBookings?: ProfileBookingRow[];
}

const STAGES: Array<{
  key: CrmLeadStage;
  label: string;
  badgeClass: string;
  dotClass: string;
}> = [
  {
    key: "new",
    label: "Nuevo",
    badgeClass: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80",
    dotClass: "bg-sky-500",
  },
  {
    key: "contacted",
    label: "Contactado",
    badgeClass: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
    dotClass: "bg-amber-500",
  },
  {
    key: "followup",
    label: "Seguimiento",
    badgeClass: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/80",
    dotClass: "bg-violet-500",
  },
  {
    key: "won",
    label: "Cerrado / Ganado",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
    dotClass: "bg-emerald-500",
  },
  {
    key: "lost",
    label: "Descartado",
    badgeClass: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
    dotClass: "bg-slate-400",
  },
];

const ACTIVITY_TYPES: Array<{
  key: Exclude<CrmActivityType, "nfc_tap">;
  label: string;
  placeholder: string;
  badgeClass: string;
  iconBg: string;
  Icon: typeof FileText;
}> = [
  {
    key: "note",
    label: "Nota",
    placeholder: "Resumen o comentario importante...",
    badgeClass: "bg-slate-100 text-slate-700",
    iconBg: "bg-slate-900 text-white",
    Icon: FileText,
  },
  {
    key: "call",
    label: "Llamada",
    placeholder: "Ej. Llamada de seguimiento — acuerdos y próximos pasos",
    badgeClass: "bg-sky-50 text-sky-700",
    iconBg: "bg-sky-600 text-white",
    Icon: Phone,
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    placeholder: "Ej. Mensaje enviado con cotización o catálogo",
    badgeClass: "bg-emerald-50 text-emerald-700",
    iconBg: "bg-[#25D366] text-white",
    Icon: MessageCircle,
  },
  {
    key: "email",
    label: "Correo",
    placeholder: "Ej. Propuesta enviada por correo electrónico",
    badgeClass: "bg-indigo-50 text-indigo-700",
    iconBg: "bg-indigo-600 text-white",
    Icon: Mail,
  },
  {
    key: "meeting",
    label: "Reunión",
    placeholder: "Ej. Demo de producto / junta de cierre",
    badgeClass: "bg-[#FFF5F0] text-[#FF5500]",
    iconBg: "bg-[#FF5500] text-white",
    Icon: Calendar,
  },
  {
    key: "task",
    label: "Tarea",
    placeholder: "Ej. Enviar contrato o confirmar entrega",
    badgeClass: "bg-amber-50 text-amber-800",
    iconBg: "bg-amber-500 text-white",
    Icon: CheckSquare,
  },
];

function getActivityMeta(type: CrmActivityType) {
  if (type === "nfc_tap") {
    return {
      key: "nfc_tap" as const,
      label: "Toque NFC",
      placeholder: "",
      badgeClass: "bg-[#FFF5F0] text-[#FF5500]",
      iconBg: "bg-[#FF5500] text-white",
      Icon: Nfc,
    };
  }
  return (
    ACTIVITY_TYPES.find((t) => t.key === type) ?? ACTIVITY_TYPES[0]
  );
}

function formatMxn(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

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

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function cleanWaDigits(phone: string | null): string | null {
  if (!phone) return null;
  const d = phone.replace(/\D/g, "");
  return d.length >= 10 ? d : null;
}

type UnifiedFeedItem =
  | {
      kind: "activity";
      id: string;
      timestamp: string;
      activity: CrmActivityRow;
      lead: CrmLeadRow | null;
    }
  | {
      kind: "booking";
      id: string;
      timestamp: string;
      booking: ProfileBookingRow;
      lead: CrmLeadRow | null;
    }
  | {
      kind: "lead_created";
      id: string;
      timestamp: string;
      lead: CrmLeadRow;
    };

export function CrmClient({
  org,
  userEmail,
  mode,
  unlocked,
  profileUrl,
  senderName,
  initialLeads,
  initialActivities = [],
  initialBookings = [],
}: CrmClientProps) {
  const router = useRouter();
  const [leads, setLeads] = useState<CrmLeadRow[]>(initialLeads);
  const [showAiCaptureModal, setShowAiCaptureModal] = useState(false);
  const [activities, setActivities] =
    useState<CrmActivityRow[]>(initialActivities);
  const [bookings] = useState<ProfileBookingRow[]>(initialBookings);

  // View state: Lista (default) | Tablero (Pipeline) | Actividad (Feed)
  const [viewMode, setViewMode] = useState<"feed" | "list" | "pipeline">("list");
  const [showPendingBar, setShowPendingBar] = useState(false);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | CrmLeadStage>("all");
  const [activityTypeFilter, setActivityTypeFilter] = useState<
    "all" | CrmActivityType | "pending_tasks"
  >("all");

  // Quick Inline Activity Composer (top of Feed)
  const [quickType, setQuickType] =
    useState<Exclude<CrmActivityType, "nfc_tap">>("note");
  const [quickLeadId, setQuickLeadId] = useState<string>("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickBody, setQuickBody] = useState("");
  const [quickDueAt, setQuickDueAt] = useState("");
  const [savingQuick, setSavingQuick] = useState(false);

  // Modal: Nuevo Contacto
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newDealValue, setNewDealValue] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newNextFollowup, setNewNextFollowup] = useState("");
  const [savingNewLead, setSavingNewLead] = useState(false);
  const [leadFormError, setLeadFormError] = useState<string | null>(null);

  // Modal: Registrar Actividad (standalone from top button)
  const [showNewActivityModal, setShowNewActivityModal] = useState(false);

  // Ficha 360° tipo HubSpot (selected contact drawer/modal)
  const [activeLeadId, setActiveLeadId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editStage, setEditStage] = useState<CrmLeadStage>("new");
  const [editDealValue, setEditDealValue] = useState("");
  const [editFollowup, setEditFollowup] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editTagsText, setEditTagsText] = useState("");
  const [savingLeadEdit, setSavingLeadEdit] = useState(false);

  // Activity Composer inside 360° Contact Card
  const [drawerActType, setDrawerActType] =
    useState<Exclude<CrmActivityType, "nfc_tap">>("note");
  const [drawerActTitle, setDrawerActTitle] = useState("");
  const [drawerActBody, setDrawerActBody] = useState("");
  const [drawerActDue, setDrawerActDue] = useState("");
  const [savingDrawerAct, setSavingDrawerAct] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }

  const leadsById = useMemo(() => {
    const map = new Map<string, CrmLeadRow>();
    for (const l of leads) map.set(l.id, l);
    return map;
  }, [leads]);

  const activeLead = useMemo(
    () => (activeLeadId ? leadsById.get(activeLeadId) ?? null : null),
    [activeLeadId, leadsById]
  );

  function openContact360(lead: CrmLeadRow) {
    setActiveLeadId(lead.id);
    setEditName(lead.full_name);
    setEditCompany(lead.company ?? "");
    setEditEmail(lead.email ?? "");
    setEditPhone(lead.phone ?? "");
    setEditStage(lead.stage);
    setEditDealValue(
      lead.deal_value !== null && lead.deal_value !== undefined
        ? String(lead.deal_value)
        : ""
    );
    setEditFollowup(toDatetimeLocalValue(lead.next_followup_at));
    setEditNotes(lead.notes ?? "");
    setEditTagsText((lead.tags ?? []).join(", "));
    setDrawerActType("note");
    setDrawerActTitle("");
    setDrawerActBody("");
    setDrawerActDue("");
  }

  // Unified chronological HubSpot feed (manual activities + Agenda Chads bookings + lead captures)
  const unifiedFeed = useMemo<UnifiedFeedItem[]>(() => {
    const items: UnifiedFeedItem[] = [];

    for (const act of activities) {
      items.push({
        kind: "activity",
        id: `act-${act.id}`,
        timestamp: act.created_at,
        activity: act,
        lead: act.lead_id ? leadsById.get(act.lead_id) ?? null : null,
      });
    }

    for (const b of bookings) {
      const matchedLead =
        leads.find(
          (l) =>
            l.email &&
            l.email.toLowerCase() === b.guest_email.toLowerCase()
        ) ?? null;
      items.push({
        kind: "booking",
        id: `bk-${b.id}`,
        timestamp: b.created_at,
        booking: b,
        lead: matchedLead,
      });
    }

    for (const lead of leads) {
      items.push({
        kind: "lead_created",
        id: `lead-${lead.id}`,
        timestamp: lead.created_at,
        lead,
      });
    }

    items.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    return items;
  }, [activities, bookings, leads, leadsById]);

  const filteredFeed = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedFeed.filter((item) => {
      if (activityTypeFilter === "pending_tasks") {
        if (
          item.kind !== "activity" ||
          item.activity.activity_type !== "task" ||
          item.activity.completed
        ) {
          return false;
        }
      } else if (activityTypeFilter !== "all") {
        if (item.kind === "activity") {
          if (item.activity.activity_type !== activityTypeFilter) return false;
        } else if (item.kind === "booking") {
          if (activityTypeFilter !== "meeting") return false;
        } else if (item.kind === "lead_created") {
          if (activityTypeFilter !== "nfc_tap") return false;
        }
      }

      if (!q) return true;
      if (item.kind === "activity") {
        return (
          item.activity.title.toLowerCase().includes(q) ||
          (item.activity.body ?? "").toLowerCase().includes(q) ||
          (item.lead?.full_name ?? "").toLowerCase().includes(q) ||
          (item.lead?.company ?? "").toLowerCase().includes(q)
        );
      }
      if (item.kind === "booking") {
        return (
          item.booking.meeting_title.toLowerCase().includes(q) ||
          item.booking.guest_name.toLowerCase().includes(q) ||
          (item.booking.guest_company ?? "").toLowerCase().includes(q)
        );
      }
      return (
        item.lead.full_name.toLowerCase().includes(q) ||
        (item.lead.company ?? "").toLowerCase().includes(q) ||
        (item.lead.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [unifiedFeed, activityTypeFilter, search]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (stageFilter !== "all" && l.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        l.full_name.toLowerCase().includes(q) ||
        (l.company ?? "").toLowerCase().includes(q) ||
        (l.email ?? "").toLowerCase().includes(q) ||
        (l.phone ?? "").toLowerCase().includes(q) ||
        (l.notes ?? "").toLowerCase().includes(q) ||
        (l.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [leads, stageFilter, search]);

  const activeLeadTimeline = useMemo(() => {
    if (!activeLead) return [];
    const list: UnifiedFeedItem[] = [];

    for (const act of activities) {
      if (act.lead_id === activeLead.id) {
        list.push({
          kind: "activity",
          id: `act-${act.id}`,
          timestamp: act.created_at,
          activity: act,
          lead: activeLead,
        });
      }
    }

    for (const b of bookings) {
      if (
        activeLead.email &&
        b.guest_email.toLowerCase() === activeLead.email.toLowerCase()
      ) {
        list.push({
          kind: "booking",
          id: `bk-${b.id}`,
          timestamp: b.created_at,
          booking: b,
          lead: activeLead,
        });
      }
    }

    list.push({
      kind: "lead_created",
      id: `lead-${activeLead.id}`,
      timestamp: activeLead.created_at,
      lead: activeLead,
    });

    list.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    return list;
  }, [activeLead, activities, bookings]);

  const kpis = useMemo(() => {
    const wonCount = leads.filter((l) => l.stage === "won").length;
    const pendingTasks = activities.filter(
      (a) => a.activity_type === "task" && !a.completed
    ).length;
    const pipelineValue = leads
      .filter((l) => l.stage !== "lost")
      .reduce((sum, l) => sum + Number(l.deal_value ?? 0), 0);
    return {
      totalContacts: leads.length,
      wonCount,
      totalActivities: activities.length + bookings.length,
      pendingTasks,
      pipelineValue,
    };
  }, [leads, activities, bookings]);

  async function createActivity(params: {
    type: Exclude<CrmActivityType, "nfc_tap">;
    leadId: string | null;
    title: string;
    body: string;
    dueAt: string;
  }): Promise<boolean> {
    if (!params.title.trim()) return false;

    if (mode === "demo") {
      const synthetic: CrmActivityRow = {
        id: `demo-act-${Date.now()}`,
        org_id: org.id,
        lead_id: params.leadId,
        activity_type: params.type,
        title: params.title.trim(),
        body: params.body.trim() || null,
        due_at: params.dueAt ? new Date(params.dueAt).toISOString() : null,
        completed: params.type !== "task" && params.type !== "meeting",
        completed_at:
          params.type !== "task" && params.type !== "meeting"
            ? new Date().toISOString()
            : null,
        created_by_email: userEmail,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setActivities((prev) => [synthetic, ...prev]);
      showToast("Actividad registrada en Mi actividad.");
      return true;
    }

    const res = await fetch("/api/crm/activities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        org_id: org.id,
        lead_id: params.leadId || null,
        activity_type: params.type,
        title: params.title.trim(),
        body: params.body.trim() || null,
        due_at: params.dueAt ? new Date(params.dueAt).toISOString() : null,
        completed: params.type !== "task" && params.type !== "meeting",
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      activity?: CrmActivityRow;
    } | null;

    if (res.ok && data?.activity) {
      setActivities((prev) => [data.activity!, ...prev]);
      showToast("Actividad registrada.");
      return true;
    }
    return false;
  }

  async function handleQuickActivitySubmit(e: FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    setSavingQuick(true);
    try {
      const ok = await createActivity({
        type: quickType,
        leadId: quickLeadId || null,
        title: quickTitle,
        body: quickBody,
        dueAt: quickDueAt,
      });
      if (ok) {
        setQuickTitle("");
        setQuickBody("");
        setQuickDueAt("");
        setShowNewActivityModal(false);
      }
    } finally {
      setSavingQuick(false);
    }
  }

  async function handleDrawerActivitySubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeLead || !drawerActTitle.trim()) return;
    setSavingDrawerAct(true);
    try {
      const ok = await createActivity({
        type: drawerActType,
        leadId: activeLead.id,
        title: drawerActTitle,
        body: drawerActBody,
        dueAt: drawerActDue,
      });
      if (ok) {
        setDrawerActTitle("");
        setDrawerActBody("");
        setDrawerActDue("");
      }
    } finally {
      setSavingDrawerAct(false);
    }
  }

  async function handleToggleActivityCompleted(act: CrmActivityRow) {
    const nextCompleted = !act.completed;
    setActivities((prev) =>
      prev.map((a) =>
        a.id === act.id
          ? {
              ...a,
              completed: nextCompleted,
              completed_at: nextCompleted ? new Date().toISOString() : null,
            }
          : a
      )
    );

    if (mode !== "demo") {
      await fetch(`/api/crm/activities/${act.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: nextCompleted }),
      });
    }
  }

  async function handleDeleteActivity(id: string) {
    setActivities((prev) => prev.filter((a) => a.id !== id));
    if (mode !== "demo") {
      await fetch(`/api/crm/activities/${id}`, { method: "DELETE" });
    }
    showToast("Actividad eliminada.");
  }

  async function handleCreateLead(e: FormEvent) {
    e.preventDefault();
    setLeadFormError(null);
    if (newName.trim().length < 2) {
      setLeadFormError("Ingresa el nombre del contacto.");
      return;
    }

    if (mode === "demo") {
      const synthetic: CrmLeadRow = {
        id: `demo-lead-${Date.now()}`,
        org_id: org.id,
        profile_id: null,
        team_card_id: null,
        seller_id: null,
        full_name: newName.trim(),
        email: newEmail.trim() || null,
        phone: newPhone.trim() || null,
        company: newCompany.trim() || null,
        prospect_role: null,
        interest: null,
        active_event_name: "Manual",
        notes: newNotes.trim() || null,
        stage: "new",
        source: "manual",
        next_followup_at: newNextFollowup
          ? new Date(newNextFollowup).toISOString()
          : null,
        tags: ["Manual"],
        deal_value: newDealValue ? Number(newDealValue) : null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setLeads((prev) => [synthetic, ...prev]);
      setShowNewLeadModal(false);
      setNewName("");
      setNewCompany("");
      setNewEmail("");
      setNewPhone("");
      setNewDealValue("");
      setNewNotes("");
      setNewNextFollowup("");
      showToast("Contacto agregado a Mi actividad.");
      return;
    }

    setSavingNewLead(true);
    try {
      const res = await fetch("/api/crm/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          org_id: org.id,
          full_name: newName.trim(),
          company: newCompany.trim() || undefined,
          email: newEmail.trim() || undefined,
          phone: newPhone.trim() || undefined,
          deal_value: newDealValue ? Number(newDealValue) : null,
          notes: newNotes.trim() || undefined,
          next_followup_at: newNextFollowup
            ? new Date(newNextFollowup).toISOString()
            : null,
          tags: ["Manual"],
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        lead?: CrmLeadRow;
        error?: string;
      } | null;

      if (!res.ok || !data?.lead) {
        setLeadFormError(data?.error ?? "No se pudo guardar el contacto.");
        return;
      }

      setLeads((prev) => [data.lead!, ...prev]);
      setShowNewLeadModal(false);
      setNewName("");
      setNewCompany("");
      setNewEmail("");
      setNewPhone("");
      setNewDealValue("");
      setNewNotes("");
      setNewNextFollowup("");
      showToast("Contacto creado.");
    } finally {
      setSavingNewLead(false);
    }
  }

  async function handleStageChange(leadId: string, nextStage: CrmLeadStage) {
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, stage: nextStage } : l))
    );
    if (activeLeadId === leadId) setEditStage(nextStage);
    if (mode !== "demo") {
      await fetch(`/api/crm/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });
    }
  }

  async function handleSaveLeadEdit(e: FormEvent) {
    e.preventDefault();
    if (!activeLead) return;
    setSavingLeadEdit(true);

    const parsedTags = editTagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
    const dealVal = editDealValue.trim() ? Number(editDealValue) : null;
    const followupIso = editFollowup
      ? new Date(editFollowup).toISOString()
      : null;

    try {
      if (mode === "demo") {
        setLeads((prev) =>
          prev.map((l) =>
            l.id === activeLead.id
              ? {
                  ...l,
                  full_name: editName.trim() || l.full_name,
                  company: editCompany.trim() || null,
                  email: editEmail.trim() || null,
                  phone: editPhone.trim() || null,
                  stage: editStage,
                  deal_value: dealVal,
                  next_followup_at: followupIso,
                  notes: editNotes.trim() || null,
                  tags: parsedTags,
                }
              : l
          )
        );
        showToast("Ficha del contacto actualizada.");
        return;
      }

      const res = await fetch(`/api/crm/leads/${activeLead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: editName.trim(),
          company: editCompany.trim() || null,
          email: editEmail.trim() || null,
          phone: editPhone.trim() || null,
          stage: editStage,
          deal_value: dealVal,
          next_followup_at: followupIso,
          notes: editNotes.trim() || null,
          tags: parsedTags,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        lead?: CrmLeadRow;
      } | null;
      if (res.ok && data?.lead) {
        setLeads((prev) =>
          prev.map((l) => (l.id === activeLead.id ? data.lead! : l))
        );
        showToast("Cambios guardados.");
      }
    } finally {
      setSavingLeadEdit(false);
    }
  }

  async function handleDeleteLead(leadId: string) {
    setLeads((prev) => prev.filter((l) => l.id !== leadId));
    setActivities((prev) => prev.filter((a) => a.lead_id !== leadId));
    if (activeLeadId === leadId) setActiveLeadId(null);
    if (mode !== "demo") {
      await fetch(`/api/crm/leads/${leadId}`, { method: "DELETE" });
    }
    showToast("Contacto eliminado.");
  }

  function handleExportCsv() {
    const header = [
      "Nombre",
      "Empresa",
      "Correo",
      "Teléfono",
      "Etapa",
      "Valor MXN",
      "Notas",
      "Fecha",
    ];
    const rows = filteredLeads.map((l) => [
      sanitizeCsvCell(l.full_name),
      sanitizeCsvCell(l.company ?? ""),
      sanitizeCsvCell(l.email ?? ""),
      sanitizeCsvCell(l.phone ?? ""),
      sanitizeCsvCell(l.stage),
      String(l.deal_value ?? ""),
      sanitizeCsvCell(l.notes ?? ""),
      l.created_at,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chads-mi-actividad-${org.slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderTimelineCard(item: UnifiedFeedItem, compact = false) {
    if (item.kind === "activity") {
      const act = item.activity;
      const meta = getActivityMeta(act.activity_type);
      const Icon = meta.Icon;
      const isTaskOrMeeting =
        act.activity_type === "task" || act.activity_type === "meeting";

      return (
        <article
          key={item.id}
          className="flex items-start gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 transition-colors hover:border-slate-300"
        >
          <span
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
          >
            <Icon className="h-4 w-4" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
                {!compact && item.lead ? (
                  <button
                    type="button"
                    onClick={() => openContact360(item.lead!)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-bold text-[#111111] hover:border-[#FF5500] hover:text-[#FF5500]"
                  >
                    <User className="h-3 w-3 text-[#FF5500]" />
                    {item.lead.full_name}
                    {item.lead.company ? ` · ${item.lead.company}` : ""}
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>{formatDateTime(act.created_at)}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteActivity(act.id)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  title="Eliminar registro"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-1.5 flex items-start gap-2">
              {isTaskOrMeeting ? (
                <button
                  type="button"
                  onClick={() => handleToggleActivityCompleted(act)}
                  className="mt-0.5 text-slate-400 hover:text-[#FF5500]"
                  title={act.completed ? "Marcar pendiente" : "Marcar completada"}
                >
                  {act.completed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>
              ) : null}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[13.5px] font-bold ${
                    act.completed && isTaskOrMeeting
                      ? "text-slate-400 line-through"
                      : "text-[#111111]"
                  }`}
                >
                  {act.title}
                </p>
                {act.body ? (
                  <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-600">
                    {act.body}
                  </p>
                ) : null}
                {act.due_at ? (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    <Clock className="h-3 w-3" />
                    Fecha programada: {formatDateTime(act.due_at)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </article>
      );
    }

    if (item.kind === "booking") {
      const b = item.booking;
      return (
        <article
          key={item.id}
          className="flex items-start gap-3 rounded-2xl border border-[#FFD6C2] bg-[#FFF5F0]/50 p-4"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FF5500] text-white">
            <Calendar className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#FF5500] px-2 py-0.5 text-[10.5px] font-bold text-white">
                  Cita · Agenda Chads
                </span>
                {!compact && item.lead ? (
                  <button
                    type="button"
                    onClick={() => openContact360(item.lead!)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-[#111111] hover:border-[#FF5500]"
                  >
                    <User className="h-3 w-3 text-[#FF5500]" />
                    {item.lead.full_name}
                  </button>
                ) : null}
              </div>
              <span className="text-[11px] text-slate-400">
                {formatDateTime(b.created_at)}
              </span>
            </div>
            <p className="mt-1.5 text-[13.5px] font-bold text-[#111111]">
              {b.meeting_title}
            </p>
            <p className="mt-0.5 text-[12px] font-semibold text-[#FF5500]">
              Programada: {formatDateTime(b.start_at)} · {b.duration_min} min
            </p>
            <p className="mt-0.5 text-[12px] text-slate-600">
              {b.guest_name} ({b.guest_email})
              {b.notes ? ` — "${b.notes}"` : ""}
            </p>
          </div>
        </article>
      );
    }

    // lead_created
    const lead = item.lead;
    return (
      <article
        key={item.id}
        className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111111] text-[#FF5500]">
          <Nfc className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-700 ring-1 ring-slate-200">
              {lead.source === "manual"
                ? "Contacto manual"
                : lead.source === "nfc_card" || lead.source === "team_nfc"
                  ? "Captura Tarjeta NFC"
                  : "Captura Tarjeta Digital"}
            </span>
            <span className="text-[11px] text-slate-400">
              {formatDateTime(lead.created_at)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13.5px] font-bold text-[#111111]">
              Nuevo registro:{" "}
              {!compact ? (
                <button
                  type="button"
                  onClick={() => openContact360(lead)}
                  className="text-[#FF5500] hover:underline"
                >
                  {lead.full_name}
                </button>
              ) : (
                lead.full_name
              )}
              {lead.company ? ` (${lead.company})` : ""}
            </p>
            {lead.deal_value ? (
              <span className="font-mono text-xs font-bold text-emerald-700">
                {formatMxn(Number(lead.deal_value))}
              </span>
            ) : null}
          </div>
          {lead.notes ? (
            <p className="mt-1 text-[12px] text-slate-600">{lead.notes}</p>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <PolarisShell
      activeNav="crm"
      orgId={org.id}
      orgName={org.name}
      orgSlug={org.slug}
      planTier={org.planTier}
      userEmail={userEmail}
      mode={mode}
      headerTitle="Contactos"
      headerMeta={`${leads.length} registrados`}
      headerStatus="Activo"
    >
      <div className="space-y-4">
        {toast ? (
          <div className="fixed bottom-20 right-5 z-[90] inline-flex items-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-xs font-bold text-white shadow-xl">
            <Check className="h-4 w-4 text-[#FF5500]" />
            {toast}
          </div>
        ) : null}

        {/* Row 1: Clean Eyebrow + H1 + 2 Right Actions */}
        <div
          data-tour="crm-pipeline"
          className="flex flex-wrap items-end justify-between gap-3"
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Contactos · {leads.length} registrados
            </p>
            <h1 className="mt-0.5 text-[26px] font-black tracking-[-0.025em] text-[#111111]">
              Contactos
            </h1>
          </div>

          {unlocked ? (
            <div className="flex flex-wrap items-center gap-2">
              {mode === "live" ? (
                <button
                  type="button"
                  onClick={() => setShowAiCaptureModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FF5500]" />
                  Captura IA
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNewActivityModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-[#111111] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5 text-[#FF5500]" />
                  Registrar actividad
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setLeadFormError(null);
                  setShowNewLeadModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.65)] transition-colors hover:bg-[#C2410C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Nuevo contacto
              </button>
            </div>
          ) : null}
        </div>

        {!unlocked ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF5F0] text-[#FF5500]">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-black text-[#111111]">
              Desbloquea Contactos y CRM con Chad Solo, Teams u Omni
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Registra contactos, notas, llamadas, WhatsApp y citas vinculadas a
              cada tarjeta NFC.
            </p>
            <Link
              href="/dashboard/plans"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF5500] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C2410C]"
            >
              <Sparkles className="h-4 w-4" />
              Ver planes
            </Link>
          </div>
        ) : (
          <>
            {/* Row 2: Search Bar + Segmented View Switcher + Compact Icon Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar nombre, correo, empresa o etiqueta..."
                  className="w-full rounded-xl border border-slate-200/90 bg-white py-2.5 pl-10 pr-4 text-[13px] text-[#111111] shadow-2xs placeholder:text-slate-400 focus:border-[#FF5500] focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={
                    viewMode === "list"
                      ? "inline-flex items-center gap-1.5 rounded-lg bg-[#FFF5F0] px-3 py-1.5 text-xs font-bold text-[#FF5500]"
                      : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#111111]"
                  }
                >
                  <List className="h-3.5 w-3.5" />
                  Lista
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("pipeline")}
                  className={
                    viewMode === "pipeline"
                      ? "inline-flex items-center gap-1.5 rounded-lg bg-[#FFF5F0] px-3 py-1.5 text-xs font-bold text-[#FF5500]"
                      : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#111111]"
                  }
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  Tablero
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("feed")}
                  className={
                    viewMode === "feed"
                      ? "inline-flex items-center gap-1.5 rounded-lg bg-[#FFF5F0] px-3 py-1.5 text-xs font-bold text-[#FF5500]"
                      : "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-[#111111]"
                  }
                >
                  <Activity className="h-3.5 w-3.5" />
                  Actividad
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowNewActivityModal(true)}
                title="Registrar actividad"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:text-[#111111]"
              >
                <Plus className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                title="Exportar CSV"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition-colors hover:border-slate-300 hover:text-[#111111]"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>

            {/* Row 3: Clickable 2-Line KPI Filter Cards Strip */}
            <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <button
                type="button"
                onClick={() => {
                  setStageFilter("all");
                  if (viewMode === "feed") setViewMode("list");
                }}
                className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                  stageFilter === "all" && viewMode !== "feed"
                    ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <p
                  className={`text-[12px] font-semibold ${
                    stageFilter === "all" && viewMode !== "feed"
                      ? "text-[#FF5500]"
                      : "text-slate-500"
                  }`}
                >
                  Contactos
                </p>
                <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                  {kpis.totalContacts.toLocaleString("es-MX")}
                </p>
              </button>

              {STAGES.map((stage) => {
                const count = leads.filter((l) => l.stage === stage.key).length;
                const active = stageFilter === stage.key && viewMode !== "feed";
                const shortLabel =
                  stage.key === "won"
                    ? "Ganados"
                    : stage.key === "new"
                      ? "Nuevos"
                      : stage.key === "contacted"
                        ? "Contactados"
                        : stage.key === "lost"
                          ? "Perdidos"
                          : stage.label;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    onClick={() => {
                      setStageFilter(stage.key);
                      if (viewMode === "feed") setViewMode("list");
                    }}
                    className={`rounded-2xl border bg-white px-4 py-3.5 text-left transition-all ${
                      active
                        ? "border-[#FF5500] ring-1 ring-[#FF5500]/20 shadow-xs"
                        : "border-slate-200/80 hover:border-slate-300"
                    }`}
                  >
                    <p className="flex items-center gap-1.5 text-[12px] font-medium text-slate-500">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${stage.dotClass}`}
                      />
                      <span className="truncate">{shortLabel}</span>
                    </p>
                    <p className="mt-1.5 text-[24px] font-bold leading-none tracking-tight text-[#111111]">
                      {count.toLocaleString("es-MX")}
                    </p>
                  </button>
                );
              })}
            </section>

            {/* Row 4: Collapsed 1-Line Summary Bar (Tasks + Pipeline + Public Link) */}
            <div className="rounded-2xl border border-slate-200/80 bg-white">
              <button
                type="button"
                onClick={() => setShowPendingBar((prev) => !prev)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-[13px] transition-colors hover:bg-slate-50/70"
              >
                <span className="flex flex-wrap items-center gap-2 font-bold text-[#111111]">
                  <span>Tareas pendientes ({kpis.pendingTasks})</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    Pipeline {formatMxn(kpis.pipelineValue)}
                  </span>
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  {showPendingBar ? "Ocultar" : "Mostrar"}
                </span>
              </button>

              {showPendingBar ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>
                      Actividades totales:{" "}
                      <strong className="text-[#111111]">
                        {kpis.totalActivities}
                      </strong>
                    </span>
                    <span className="text-slate-300">·</span>
                    <a
                      href={profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[#FF5500] hover:underline"
                    >
                      {profileUrl.replace(/^https?:\/\//, "")}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode("feed");
                      setActivityTypeFilter("pending_tasks");
                      setShowPendingBar(false);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-[#111111] hover:border-[#FF5500] hover:text-[#FF5500]"
                  >
                    Ver tareas en Actividad →
                  </button>
                </div>
              ) : null}
            </div>

            {/* VIEW 1: HUBSPOT-STYLE ACTIVITY FEED */}
            {viewMode === "feed" ? (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Left (4 cols): Quick Activity Logger Card (HubSpot-style) */}
                <section className="h-fit rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-4">
                  <h2 className="text-sm font-black text-[#111111]">
                    Registrar nueva actividad
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Agrega una nota, llamada, WhatsApp, correo, reunión o tarea.
                  </p>

                  {/* 6 Activity Type Chips */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    {ACTIVITY_TYPES.map((t) => {
                      const Icon = t.Icon;
                      const active = quickType === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setQuickType(t.key)}
                          className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11.5px] font-bold transition-all ${
                            active
                              ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                              : "border-slate-200 bg-[#F8FAFC] text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleQuickActivitySubmit}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600">
                        Asociar a contacto (opcional)
                      </label>
                      <select
                        value={quickLeadId}
                        onChange={(e) => setQuickLeadId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      >
                        <option value="">Actividad general (sin contacto)</option>
                        {leads.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.full_name}
                            {l.company ? ` · ${l.company}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600">
                        Título / Resumen *
                      </label>
                      <input
                        type="text"
                        required
                        value={quickTitle}
                        onChange={(e) => setQuickTitle(e.target.value)}
                        placeholder={
                          ACTIVITY_TYPES.find((t) => t.key === quickType)
                            ?.placeholder ?? "Resumen..."
                        }
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-600">
                        Detalle / Notas
                      </label>
                      <textarea
                        rows={3}
                        value={quickBody}
                        onChange={(e) => setQuickBody(e.target.value)}
                        placeholder="Escribe los acuerdos, comentarios o contexto..."
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>

                    {quickType === "task" || quickType === "meeting" ? (
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-slate-600">
                          {quickType === "task"
                            ? "Fecha límite de la tarea"
                            : "Fecha y hora de la reunión"}
                        </label>
                        <input
                          type="datetime-local"
                          value={quickDueAt}
                          onChange={(e) => setQuickDueAt(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                        />
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={savingQuick}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] py-2.5 text-xs font-black text-white shadow-xs transition-all hover:bg-[#C2410C] disabled:opacity-60"
                    >
                      {savingQuick ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      Guardar en Mi actividad
                    </button>
                  </form>
                </section>

                {/* Right (8 cols): Chronological Activity Timeline */}
                <section className="space-y-3 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white p-3">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Buscar en toda tu actividad..."
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          { id: "all", label: "Todo" },
                          { id: "pending_tasks", label: "Tareas pendientes" },
                          { id: "note", label: "Notas" },
                          { id: "call", label: "Llamadas" },
                          { id: "whatsapp", label: "WhatsApp" },
                          { id: "email", label: "Correos" },
                          { id: "meeting", label: "Reuniones" },
                          { id: "nfc_tap", label: "Capturas" },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setActivityTypeFilter(f.id)}
                          className={
                            activityTypeFilter === f.id
                              ? "rounded-lg bg-[#111111] px-2.5 py-1 text-[11px] font-bold text-white"
                              : "rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                          }
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredFeed.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
                      No hay registros que coincidan con este filtro. Registra tu
                      primera actividad a la izquierda.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredFeed.map((item) => renderTimelineCard(item))}
                    </div>
                  )}
                </section>
              </div>
            ) : null}

            {/* VIEW 2: CONTACTS LIST (CLICK ANY ROW FOR HUBSPOT 360° DRAWER) */}
            {viewMode === "list" ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-white text-[11px] font-semibold text-slate-400">
                        <th className="px-5 py-3.5">Contacto</th>
                        <th className="px-4 py-3.5">Estatus</th>
                        <th className="px-4 py-3.5">Actividades</th>
                        <th className="px-4 py-3.5">Seguimiento</th>
                        <th className="px-4 py-3.5">Valor</th>
                        <th className="px-5 py-3.5 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLeads.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-5 py-12 text-center text-xs text-slate-400"
                          >
                            No hay contactos en esta vista. Haz clic en &quot;+
                            Nuevo contacto&quot; para agregar el primero.
                          </td>
                        </tr>
                      ) : (
                        filteredLeads.map((lead) => {
                          const stageInfo =
                            STAGES.find((s) => s.key === lead.stage) ??
                            STAGES[0];
                          const actCount = activities.filter(
                            (a) => a.lead_id === lead.id
                          ).length;
                          const waDigits = cleanWaDigits(lead.phone);

                          return (
                            <tr
                              key={lead.id}
                              onClick={() => openContact360(lead)}
                              className="cursor-pointer transition-colors hover:bg-slate-50/80"
                            >
                              <td className="px-5 py-3.5">
                                <p className="font-bold text-[#111111]">
                                  {lead.full_name}
                                </p>
                                <p className="text-[11.5px] text-slate-400">
                                  {[lead.company, lead.email]
                                    .filter(Boolean)
                                    .join(" · ") || "Sin correo"}
                                </p>
                              </td>
                              <td
                                className="px-4 py-3.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <select
                                  value={lead.stage}
                                  onChange={(e) =>
                                    handleStageChange(
                                      lead.id,
                                      e.target.value as CrmLeadStage
                                    )
                                  }
                                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold outline-none ${stageInfo.badgeClass}`}
                                >
                                  {STAGES.map((s) => (
                                    <option key={s.key} value={s.key}>
                                      {s.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-600">
                                {actCount > 0 ? `${actCount} reg.` : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-xs text-slate-500">
                                {lead.next_followup_at
                                  ? formatDateTime(lead.next_followup_at)
                                  : "—"}
                              </td>
                              <td className="px-4 py-3.5 font-mono text-xs font-bold text-[#111111]">
                                {lead.deal_value
                                  ? formatMxn(Number(lead.deal_value))
                                  : "—"}
                              </td>
                              <td
                                className="px-5 py-3.5 text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center gap-1">
                                  {waDigits ? (
                                    <a
                                      href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hola ${lead.full_name}, soy ${senderName}.`)}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                                      title="WhatsApp"
                                    >
                                      <MessageCircle className="h-4 w-4" />
                                    </a>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLead(lead.id)}
                                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                    title="Eliminar"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openContact360(lead)}
                                    className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-[#FF5500] hover:text-[#FF5500]"
                                    title="Abrir ficha 360°"
                                  >
                                    <ChevronRight className="h-4 w-4" />
                                  </button>
                                </div>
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

            {/* VIEW 3: HUBSPOT PIPELINE (KANBAN) */}
            {viewMode === "pipeline" ? (
              <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                {STAGES.map((stage) => {
                  const stageLeads = filteredLeads.filter(
                    (l) => l.stage === stage.key
                  );
                  const stageTotal = stageLeads.reduce(
                    (sum, l) => sum + Number(l.deal_value ?? 0),
                    0
                  );
                  return (
                    <div
                      key={stage.key}
                      className="flex flex-col rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-3"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${stage.dotClass}`}
                          />
                          <span className="text-xs font-black text-[#111111]">
                            {stage.label}
                          </span>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-bold text-slate-600 ring-1 ring-slate-200">
                          {stageLeads.length}
                        </span>
                      </div>
                      <p className="mb-3 font-mono text-[11px] font-bold text-slate-500">
                        {formatMxn(stageTotal)}
                      </p>

                      <div className="space-y-2">
                        {stageLeads.length === 0 ? (
                          <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-[11px] text-slate-400">
                            Sin oportunidades
                          </p>
                        ) : (
                          stageLeads.map((lead) => (
                            <div
                              key={lead.id}
                              onClick={() => openContact360(lead)}
                              className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition-all hover:border-[#FF5500]"
                            >
                              <p className="text-xs font-bold text-[#111111]">
                                {lead.full_name}
                              </p>
                              {lead.company ? (
                                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                                  <Building2 className="h-3 w-3" />
                                  <span className="truncate">{lead.company}</span>
                                </p>
                              ) : null}
                              <div className="mt-2 flex items-center justify-between text-[11px]">
                                <span className="font-mono font-bold text-emerald-700">
                                  {lead.deal_value
                                    ? formatMxn(Number(lead.deal_value))
                                    : "—"}
                                </span>
                                <span className="text-slate-400">
                                  {
                                    activities.filter(
                                      (a) => a.lead_id === lead.id
                                    ).length
                                  }{" "}
                                  act.
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </section>
            ) : null}
          </>
        )}
      </div>

      {/* HUBSPOT 360° CONTACT DRAWER (Properties Left + Activity Timeline & Composer Right) */}
      {activeLead ? (
        <div
          className="fixed inset-0 z-[75] flex justify-end bg-black/55 backdrop-blur-xs"
          onClick={() => setActiveLeadId(null)}
        >
          <div
            className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#111111] px-6 py-4 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5500] text-sm font-black text-white">
                  {activeLead.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="text-base font-black">{activeLead.full_name}</h2>
                  <p className="text-xs text-zinc-400">
                    {[activeLead.company, activeLead.email]
                      .filter(Boolean)
                      .join(" · ") || "Ficha 360° del contacto"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {cleanWaDigits(activeLead.phone) ? (
                  <a
                    href={`https://wa.me/${cleanWaDigits(activeLead.phone)}?text=${encodeURIComponent(`Hola ${activeLead.full_name}, soy ${senderName}.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1FB858]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={() => setActiveLeadId(null)}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* 2-Column HubSpot Record Body */}
            <div className="grid flex-1 overflow-y-auto lg:grid-cols-12">
              {/* LEFT: Contact Properties */}
              <form
                onSubmit={handleSaveLeadEdit}
                className="space-y-3 border-b border-slate-200 bg-[#F8FAFC] p-5 lg:col-span-5 lg:border-b-0 lg:border-r"
              >
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Propiedades del contacto
                </p>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Nombre completo
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                      Empresa
                    </label>
                    <input
                      type="text"
                      value={editCompany}
                      onChange={(e) => setEditCompany(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                      Valor (MXN)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editDealValue}
                      onChange={(e) => setEditDealValue(e.target.value)}
                      placeholder="15000"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Etapa del pipeline
                  </label>
                  <select
                    value={editStage}
                    onChange={(e) =>
                      setEditStage(e.target.value as CrmLeadStage)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#111111]"
                  >
                    {STAGES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                      Correo
                    </label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Próximo seguimiento
                  </label>
                  <input
                    type="datetime-local"
                    value={editFollowup}
                    onChange={(e) => setEditFollowup(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Etiquetas (separadas por coma)
                  </label>
                  <input
                    type="text"
                    value={editTagsText}
                    onChange={(e) => setEditTagsText(e.target.value)}
                    placeholder="VIP, Cotización, Expo"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold text-slate-600">
                    Nota general
                  </label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#111111]"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteLead(activeLead.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                  <button
                    type="submit"
                    disabled={savingLeadEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#111111] px-4 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-60"
                  >
                    {savingLeadEdit ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5 text-[#FF5500]" />
                    )}
                    Guardar cambios
                  </button>
                </div>
              </form>

              {/* RIGHT: AI Follow-up + Contact Activity Composer + Chronological Timeline */}
              <div className="space-y-4 p-5 lg:col-span-7">
                {mode === "live" ? (
                  <AiLeadFollowupBox orgId={org.id} leadId={activeLead.id} />
                ) : null}

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                  <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Agregar actividad a {activeLead.full_name}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {ACTIVITY_TYPES.map((t) => {
                      const Icon = t.Icon;
                      const active = drawerActType === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setDrawerActType(t.key)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${
                            active
                              ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                              : "border-slate-200 bg-[#F8FAFC] text-slate-600"
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={handleDrawerActivitySubmit}
                    className="mt-3 space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={drawerActTitle}
                      onChange={(e) => setDrawerActTitle(e.target.value)}
                      placeholder={
                        ACTIVITY_TYPES.find((t) => t.key === drawerActType)
                          ?.placeholder ?? "Resumen..."
                      }
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={drawerActBody}
                      onChange={(e) => setDrawerActBody(e.target.value)}
                      placeholder="Detalles adicionales (opcional)..."
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111] focus:border-[#FF5500] focus:bg-white focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {drawerActType === "task" || drawerActType === "meeting" ? (
                        <input
                          type="datetime-local"
                          value={drawerActDue}
                          onChange={(e) => setDrawerActDue(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#111111]"
                        />
                      ) : (
                        <span />
                      )}
                      <button
                        type="submit"
                        disabled={savingDrawerAct}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-xs font-black text-white hover:bg-[#C2410C] disabled:opacity-60"
                      >
                        {savingDrawerAct ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                        Registrar {ACTIVITY_TYPES.find((t) => t.key === drawerActType)?.label}
                      </button>
                    </div>
                  </form>
                </div>

                <div>
                  <p className="mb-2.5 text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Línea de tiempo ({activeLeadTimeline.length})
                  </p>
                  <div className="space-y-2.5">
                    {activeLeadTimeline.map((item) =>
                      renderTimelineCard(item, true)
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL: NUEVO CONTACTO */}
      {showNewLeadModal ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setShowNewLeadModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-black text-[#111111]">
                Agregar nuevo contacto
              </h2>
              <button
                type="button"
                onClick={() => setShowNewLeadModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLead} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Ana Sofía Morales"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Empresa
                  </label>
                  <input
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="Empresa MX"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Valor estimado (MXN)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newDealValue}
                    onChange={(e) => setNewDealValue(e.target.value)}
                    placeholder="25000"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    WhatsApp / Teléfono
                  </label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+52 81 1234 5678"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Correo
                  </label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="contacto@empresa.mx"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Próximo seguimiento
                </label>
                <input
                  type="datetime-local"
                  value={newNextFollowup}
                  onChange={(e) => setNewNextFollowup(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Notas
                </label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Contexto inicial..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                />
              </div>

              {leadFormError ? (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {leadFormError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={savingNewLead}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] py-2.5 text-sm font-black text-white hover:bg-[#C2410C] disabled:opacity-60"
              >
                {savingNewLead ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Guardar contacto
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {/* MODAL: REGISTRAR ACTIVIDAD MANUAL (from top button on any view) */}
      {showNewActivityModal ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setShowNewActivityModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-black text-[#111111]">
                Registrar actividad en Mi actividad
              </h2>
              <button
                type="button"
                onClick={() => setShowNewActivityModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-1.5">
              {ACTIVITY_TYPES.map((t) => {
                const Icon = t.Icon;
                const active = quickType === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setQuickType(t.key)}
                    className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-bold ${
                      active
                        ? "border-[#FF5500] bg-[#FFF5F0] text-[#FF5500]"
                        : "border-slate-200 bg-[#F8FAFC] text-slate-600"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleQuickActivitySubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Contacto (opcional)
                </label>
                <select
                  value={quickLeadId}
                  onChange={(e) => setQuickLeadId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111111]"
                >
                  <option value="">Actividad general</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.full_name}
                      {l.company ? ` · ${l.company}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Título / Resumen *
                </label>
                <input
                  type="text"
                  required
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={
                    ACTIVITY_TYPES.find((t) => t.key === quickType)
                      ?.placeholder ?? "Resumen..."
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Detalles
                </label>
                <textarea
                  rows={3}
                  value={quickBody}
                  onChange={(e) => setQuickBody(e.target.value)}
                  placeholder="Notas, acuerdos o seguimiento..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                />
              </div>
              {quickType === "task" || quickType === "meeting" ? (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Fecha programada
                  </label>
                  <input
                    type="datetime-local"
                    value={quickDueAt}
                    onChange={(e) => setQuickDueAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-[#111111]"
                  />
                </div>
              ) : null}

              <button
                type="submit"
                disabled={savingQuick}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5500] py-2.5 text-sm font-black text-white hover:bg-[#C2410C] disabled:opacity-60"
              >
                {savingQuick ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Guardar actividad
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <AiCrmQuickCaptureModal
        open={showAiCaptureModal}
        onClose={() => setShowAiCaptureModal(false)}
        orgId={org.id}
        onLeadCreated={() => {
          router.refresh();
          window.location.reload();
        }}
      />
    </PolarisShell>
  );
}
