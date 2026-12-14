"use client";

import { useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  KeyRound,
  MailPlus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { PolarisShell } from "@/components/polaris-shell";
import type { InternalAdminRole, InternalAdminRow } from "@/lib/types/database";

export interface SafePendingInvite {
  id: string;
  email: string;
  role: InternalAdminRole;
  invited_by_email: string;
  expires_at: string;
  created_at: string;
}

interface AdminTeamClientProps {
  currentAdmin: InternalAdminRow;
  userEmail: string;
  initialAdmins: InternalAdminRow[];
  initialInvites: SafePendingInvite[];
}

function formatDate(iso: string): string {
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

export function AdminTeamClient({
  currentAdmin,
  userEmail,
  initialAdmins,
  initialInvites,
}: AdminTeamClientProps) {
  const [admins, setAdmins] = useState<InternalAdminRow[]>(initialAdmins);
  const [invites, setInvites] = useState<SafePendingInvite[]>(initialInvites);

  const [emailPrefix, setEmailPrefix] = useState("");
  const [role, setRole] = useState<InternalAdminRole>("operator");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const isSuperAdmin = currentAdmin.role === "super_admin";

  async function handleCreateInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setGeneratedUrl(null);

    const raw = emailPrefix.trim().toLowerCase();
    const fullEmail = raw.includes("@") ? raw : `${raw}@chads.mx`;

    if (!/^[^@\s]+@chads\.mx$/i.test(fullEmail)) {
      setError("Solo se permiten correos corporativos con dominio @chads.mx.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fullEmail, role }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        invite?: SafePendingInvite;
        inviteUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.invite || !data.inviteUrl) {
        setError(data.error ?? "No se pudo generar la invitación.");
        return;
      }

      setInvites((prev) => [
        data.invite!,
        ...prev.filter((i) => i.email.toLowerCase() !== fullEmail),
      ]);
      setGeneratedUrl(data.inviteUrl);
      setEmailPrefix("");
    } catch {
      setError("Error de red al crear la invitación.");
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyInvite() {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      // ignore
    }
  }

  async function handleToggleActive(member: InternalAdminRow) {
    const nextActive = !member.active;
    const res = await fetch(`/api/admin/team/${member.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: nextActive }),
    });
    if (res.ok) {
      setAdmins((prev) =>
        prev.map((a) => (a.id === member.id ? { ...a, active: nextActive } : a))
      );
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    const res = await fetch(`/api/admin/team/${inviteId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    }
  }

  return (
    <PolarisShell
      activeNav="admin-team"
      orgName="Chads Back Office"
      orgSlug="admin.chads.mx"
      planTier="omni"
      userEmail={userEmail}
      mode="live"
      headerTitle="Equipo Interno @chads.mx"
      headerMeta="Acceso por invitación"
      headerStatus="Solo @chads.mx"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-polaris-ink">
            Equipo Interno · admin.chads.mx
          </h1>
          <p className="mt-1 text-sm text-polaris-muted">
            Control de acceso estricto: únicamente miembros invitados con correo
            corporativo <code className="font-mono">@chads.mx</code> pueden
            entrar al Back Office.
          </p>
        </div>

        {/* Invite Form (Super Admin Only) */}
        {isSuperAdmin ? (
          <section className="rounded-2xl border border-polaris-border bg-white p-6 shadow-polaris">
            <div className="flex items-center gap-2 text-sm font-semibold text-polaris-ink">
              <MailPlus className="h-4 w-4 text-chads-accent" />
              Invitar nuevo miembro del equipo (@chads.mx)
            </div>
            <p className="mt-1 text-xs text-polaris-muted">
              Genera un enlace único de registro válido por 72 horas. El
              registro público está bloqueado en{" "}
              <code className="font-mono">admin.chads.mx</code>.
            </p>

            <form
              onSubmit={handleCreateInvite}
              className="mt-4 flex flex-wrap items-end gap-3"
            >
              <div className="min-w-[240px] flex-1">
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Correo corporativo *
                </label>
                <div className="flex overflow-hidden rounded-xl border border-polaris-borderStrong bg-white focus-within:border-chads-accent">
                  <input
                    type="text"
                    required
                    value={emailPrefix}
                    onChange={(e) => setEmailPrefix(e.target.value)}
                    placeholder="erik.rowe"
                    className="min-w-0 flex-1 px-3 py-2 text-sm text-polaris-ink focus:outline-none"
                  />
                  <span className="flex items-center bg-[#F3F4F6] px-3 font-mono text-xs font-semibold text-polaris-muted">
                    @chads.mx
                  </span>
                </div>
              </div>

              <div className="w-44">
                <label className="mb-1 block text-xs font-medium text-polaris-ink">
                  Rol
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as InternalAdminRole)}
                  className="w-full rounded-xl border border-polaris-borderStrong bg-white px-3 py-2 text-xs font-medium text-polaris-ink"
                >
                  <option value="operator">Operador (Pedidos/Envíos)</option>
                  <option value="super_admin">Super Admin (Invitaciones)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-chads-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-chads-accentHover disabled:opacity-60"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {creating ? "Generando..." : "Generar invitación"}
              </button>
            </form>

            {error ? (
              <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            ) : null}

            {generatedUrl ? (
              <div className="mt-4 rounded-2xl border border-polaris-peachBorder bg-polaris-peachBg p-4">
                <p className="text-xs font-semibold text-[#9A3412]">
                  Enlace de invitación único (válido por 72 h):
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="flex-1 break-all rounded-xl bg-white px-3 py-2 font-mono text-xs text-polaris-ink">
                    {generatedUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-polaris-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-black"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar enlace
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Active Internal Admins Table */}
        <section className="rounded-2xl border border-polaris-border bg-white shadow-polaris">
          <div className="border-b border-polaris-border px-5 py-3.5">
            <h2 className="text-sm font-semibold text-polaris-ink">
              Miembros autorizados ({admins.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-polaris-border bg-polaris-canvas/50 text-[11px] font-medium text-polaris-muted">
                  <th className="px-5 py-2.5">Miembro</th>
                  <th className="px-4 py-2.5">Rol</th>
                  <th className="px-4 py-2.5">Estado</th>
                  <th className="px-4 py-2.5">Invitado por</th>
                  <th className="px-5 py-2.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-polaris-border">
                {admins.map((member) => {
                  const isSelf = member.id === currentAdmin.id;
                  return (
                    <tr key={member.id} className="hover:bg-polaris-surfaceHover">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-polaris-ink">
                          {member.full_name || member.email}
                        </p>
                        <p className="font-mono text-[11px] text-polaris-muted">
                          {member.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11px] font-semibold text-polaris-ink">
                          <ShieldCheck className="h-3 w-3 text-chads-accent" />
                          {member.role === "super_admin"
                            ? "Super Admin"
                            : "Operador"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={
                            member.active
                              ? "rounded-full bg-polaris-successBg px-2.5 py-0.5 text-[11px] font-medium text-polaris-successInk"
                              : "rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-700"
                          }
                        >
                          {member.active ? "Activo" : "Revocado"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-polaris-muted">
                        {member.invited_by_email ?? "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {isSuperAdmin && !isSelf ? (
                          <button
                            type="button"
                            onClick={() => handleToggleActive(member)}
                            className="inline-flex items-center gap-1 rounded-lg border border-polaris-border bg-white px-2.5 py-1 text-xs font-medium text-polaris-ink hover:bg-polaris-canvas"
                          >
                            {member.active ? (
                              <>
                                <UserX className="h-3.5 w-3.5 text-red-600" />
                                Desactivar
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                                Reactivar
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-polaris-subtle">
                            {isSelf ? "Tu cuenta" : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pending Invites */}
        {invites.length > 0 ? (
          <section className="rounded-2xl border border-polaris-border bg-white shadow-polaris">
            <div className="border-b border-polaris-border px-5 py-3.5">
              <h2 className="text-sm font-semibold text-polaris-ink">
                Invitaciones pendientes ({invites.length})
              </h2>
            </div>
            <div className="divide-y divide-polaris-border">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-polaris-ink">
                      {inv.email}
                    </p>
                    <p className="text-[11px] text-polaris-muted">
                      Rol: {inv.role} · Expira {formatDate(inv.expires_at)}
                    </p>
                  </div>
                  {isSuperAdmin ? (
                    <button
                      type="button"
                      onClick={() => handleRevokeInvite(inv.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-polaris-border px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Revocar
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </PolarisShell>
  );
}
