"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Contact2,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Terminal,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import {
  getPlanConfig,
  hasPlanFeature,
  type PlanTier,
} from "@/lib/plans/entitlements";
import { ChadsLogo } from "@/components/chads-logo";
import { AgenticCommandBar } from "@/components/agentic-command-bar";
import {
  DEMO_ACCOUNT_EMAIL,
  DemoSwitcherBanner,
} from "@/components/demo-switcher-banner";
import { DemoGuidedTour } from "@/components/demo-guided-tour";

export type PolarisNavKey =
  | "assistant"
  | "overview"
  | "profile"
  | "my-card"
  | "crm"
  | "team"
  | "orders"
  | "admin-inventory"
  | "admin-blog"
  | "admin-team"
  | "plans"
  | "settings";

const DEFAULT_HEADER_TITLES: Record<PolarisNavKey, string> = {
  assistant: "Agente Chads",
  profile: "Mi Perfil",
  "my-card": "Mis Tarjetas",
  crm: "Contactos",
  team: "Equipo",
  overview: "Resumen Enterprise",
  orders: "Pedidos",
  "admin-inventory": "Inventario NFC",
  "admin-blog": "Blog",
  "admin-team": "Equipo @chads.mx",
  plans: "Planes & IA",
  settings: "Configuración",
};

interface PolarisShellProps {
  activeNav: PolarisNavKey;
  orgId?: string;
  orgName: string;
  orgSlug: string;
  planTier?: PlanTier;
  userEmail: string | null;
  mode: "live" | "demo";
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  headerTitle?: string;
  headerMeta?: string;
  headerStatus?: string;
  children: ReactNode;
}

export function PolarisShell({
  activeNav,
  orgId,
  orgName,
  planTier = "omni",
  userEmail,
  mode,
  headerTitle,
  children,
}: PolarisShellProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDemoHost, setIsDemoHost] = useState(false);
  const [isDevHost, setIsDevHost] = useState(false);

  useEffect(() => {
    const demoDomain = (
      process.env.NEXT_PUBLIC_DEMO_DOMAIN ?? "demo.chads.mx"
    ).toLowerCase();
    const currentHost = window.location.hostname.toLowerCase();
    if (
      currentHost === demoDomain ||
      window.location.pathname.startsWith("/demo")
    ) {
      setIsDemoHost(true);
    }
    if (
      currentHost.startsWith("dev.") ||
      currentHost.includes("-dev.") ||
      currentHost.endsWith(".vercel.app")
    ) {
      setIsDevHost(true);
    }
    try {
      if (window.localStorage.getItem("chads_sidebar_collapsed_v1") === "1") {
        setSidebarCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "chads_sidebar_collapsed_v1",
          next ? "1" : "0"
        );
      } catch {
        // ignore
      }
      return next;
    });
  }

  const plan = getPlanConfig(planTier);
  const canSolo = hasPlanFeature(planTier, "soloNfcCard");
  const canCrm = hasPlanFeature(planTier, "miniCrm");
  const canTeams = hasPlanFeature(planTier, "teamsSuite");
  const canOmni = hasPlanFeature(planTier, "omniPhygital");
  const canDev = hasPlanFeature(planTier, "devStudio");

  const isDemoSession =
    mode === "demo" ||
    isDemoHost ||
    userEmail?.trim().toLowerCase() === DEMO_ACCOUNT_EMAIL;

  const isAdminView =
    !isDemoSession &&
    (activeNav === "orders" ||
      activeNav === "admin-inventory" ||
      activeNav === "admin-blog" ||
      activeNav === "admin-team" ||
      Boolean(userEmail?.toLowerCase().endsWith("@chads.mx")));

  const resolvedTitle = headerTitle ?? DEFAULT_HEADER_TITLES[activeNav];

  const initials =
    orgName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase() || "CH";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function navItem(
    params: {
      key: PolarisNavKey;
      href: string;
      label: string;
      Icon: typeof UserCircle2;
      locked?: boolean;
    },
    collapsed: boolean
  ) {
    const { key, href, label, Icon, locked } = params;
    const isActive = activeNav === key;

    return (
      <Link
        key={key}
        href={href}
        title={collapsed ? label : undefined}
        onClick={() => setMobileMenuOpen(false)}
        className={
          isActive
            ? `flex items-center rounded-xl bg-[#FF5500] py-2.5 text-[13px] font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,85,0,0.55)] transition-all ${
                collapsed ? "justify-center px-2" : "justify-between px-3.5"
              }`
            : `flex items-center rounded-xl py-2.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-[#111111] ${
                collapsed ? "justify-center px-2" : "justify-between px-3.5"
              }`
        }
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon
            className={
              isActive
                ? "h-4 w-4 shrink-0 text-white"
                : "h-4 w-4 shrink-0 text-slate-400"
            }
          />
          {!collapsed ? <span className="truncate">{label}</span> : null}
        </span>
        {!collapsed && locked ? (
          <Lock
            className={
              isActive
                ? "h-3.5 w-3.5 shrink-0 text-white/80"
                : "h-3.5 w-3.5 shrink-0 text-slate-400"
            }
          />
        ) : null}
      </Link>
    );
  }

  function renderNavContent(collapsed: boolean, isMobile = false) {
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Clean Brand Header */}
          <div
            className={`flex h-16 items-center ${
              collapsed ? "justify-center px-2" : "justify-between px-4"
            }`}
          >
            {collapsed ? (
              <Link
                href={plan.defaultRoute}
                title="Chads"
                className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-slate-100"
              >
                <ChadsLogo variant="mark" size="sm" tone="badge" />
              </Link>
            ) : (
              <>
                <Link
                  href={plan.defaultRoute}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-w-0 items-center gap-2"
                >
                  <ChadsLogo variant="lockup" size="sm" />
                  {isDevHost ? (
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-amber-800">
                      DEV
                    </span>
                  ) : null}
                </Link>

                {isMobile ? (
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#111111]"
                    aria-label="Cerrar menú"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : null}
              </>
            )}
          </div>

          {/* Flat Clean Navigation */}
          <nav className={`space-y-1 pb-4 pt-1 ${collapsed ? "px-2" : "px-3"}`}>
            {navItem(
              {
                key: "assistant",
                href: "/dashboard/assistant",
                label: "Agente Chads",
                Icon: Sparkles,
              },
              collapsed
            )}
            {navItem(
              {
                key: "profile",
                href: "/dashboard/profile",
                label: "Mi Perfil",
                Icon: UserCircle2,
              },
              collapsed
            )}
            {navItem(
              {
                key: "my-card",
                href: "/dashboard/my-card",
                label: "Mis Tarjetas",
                Icon: CreditCard,
                locked: !canSolo,
              },
              collapsed
            )}
            {navItem(
              {
                key: "crm",
                href: "/dashboard/crm",
                label: "Contactos",
                Icon: Contact2,
                locked: !canCrm,
              },
              collapsed
            )}

            {canTeams || planTier === "teams" || planTier === "omni"
              ? navItem(
                  {
                    key: "team",
                    href: "/dashboard/team",
                    label: "Equipo",
                    Icon: Users,
                    locked: !canTeams,
                  },
                  collapsed
                )
              : null}

            {canOmni || planTier === "omni"
              ? navItem(
                  {
                    key: "overview",
                    href: "/dashboard",
                    label: "Resumen Enterprise",
                    Icon: LayoutDashboard,
                    locked: !canOmni,
                  },
                  collapsed
                )
              : null}

            <div className="my-2.5 border-t border-slate-100" />

            {navItem(
              {
                key: "plans",
                href: "/dashboard/plans",
                label: "Planes & IA",
                Icon: ShoppingBag,
              },
              collapsed
            )}
            {navItem(
              {
                key: "settings",
                href: "/dashboard/settings",
                label: "Configuración",
                Icon: Settings,
              },
              collapsed
            )}

            {canDev && (canOmni || planTier === "omni") ? (
              <Link
                href="/dashboard/cards"
                title={collapsed ? "$ chads dev" : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center rounded-xl py-2.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100/80 hover:text-[#111111] ${
                  collapsed ? "justify-center px-2" : "justify-between px-3.5"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Terminal className="h-4 w-4 shrink-0 text-slate-400" />
                  {!collapsed ? (
                    <span className="font-mono text-xs font-semibold">
                      $ chads dev
                    </span>
                  ) : null}
                </span>
                {!collapsed ? (
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                ) : null}
              </Link>
            ) : null}

            {isAdminView ? (
              <>
                <div className="my-2.5 border-t border-slate-100" />
                {navItem(
                  {
                    key: "orders",
                    href: "/admin/orders",
                    label: "Pedidos",
                    Icon: Package,
                  },
                  collapsed
                )}
                {navItem(
                  {
                    key: "admin-inventory",
                    href: "/admin/inventory",
                    label: "Inventario NFC",
                    Icon: CreditCard,
                  },
                  collapsed
                )}
                {navItem(
                  {
                    key: "admin-blog",
                    href: "/admin/blog",
                    label: "Blog SEO",
                    Icon: BookOpen,
                  },
                  collapsed
                )}
                {navItem(
                  {
                    key: "admin-team",
                    href: "/admin/team",
                    label: "Equipo Chads",
                    Icon: ShieldCheck,
                  },
                  collapsed
                )}
              </>
            ) : null}
          </nav>
        </div>

        {/* Clean Bottom User / Plan Card */}
        <div className={`border-t border-slate-100 ${collapsed ? "p-2" : "p-3"}`}>
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                title={orgName}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white"
              >
                {initials}
              </div>
              {mode === "live" ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#111111]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ) : (
            <div className="rounded-xl bg-[#F8FAFC] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-bold text-[#111111]">
                      {orgName}
                    </p>
                    <p className="truncate text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                      Plan {plan.shortName}
                    </p>
                  </div>
                </div>
                {mode === "live" ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    title="Cerrar sesión"
                    aria-label="Cerrar sesión"
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-[#111111] disabled:opacity-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-slate-200/60 p-0.5">
                <Link
                  href={
                    isDemoSession
                      ? `/demo/acquire?plan=${planTier}`
                      : `/store?plan=${planTier === "free" ? "solo" : planTier}`
                  }
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-md bg-white px-2 py-1 text-center text-[11px] font-bold text-[#111111] shadow-2xs transition-colors hover:text-[#FF5500]"
                >
                  Pedir NFC
                </Link>
                <Link
                  href="/dashboard/plans"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-md px-2 py-1 text-center text-[11px] font-semibold text-slate-600 transition-colors hover:text-[#111111]"
                >
                  Mejorar
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6FA] font-lato text-[#111111]">
      {/* Demo Product Switcher Banner (only in demo environment / demo@chads.mx) */}
      <div className="sticky top-0 z-40">
        <DemoSwitcherBanner
          userEmail={userEmail}
          isDemoSession={isDemoSession}
          currentPlan={planTier}
          orgName={orgName}
        />
      </div>

      {isDemoSession ? (
        <DemoGuidedTour
          isDemoSession={isDemoSession}
          currentPlan={planTier}
          orgName={orgName}
        />
      ) : null}

      <div className="flex flex-1">
        {/* Desktop Floating Rounded White Sidebar */}
        <div
          className={`hidden shrink-0 transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen lg:p-3 lg:pr-0 ${
            sidebarCollapsed ? "w-[80px]" : "w-[238px]"
          }`}
        >
          <aside className="relative h-full rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
            <button
              type="button"
              onClick={toggleSidebar}
              title={sidebarCollapsed ? "Expandir menú" : "Minimizar menú"}
              aria-label={sidebarCollapsed ? "Expandir menú" : "Minimizar menú"}
              className="absolute -right-3 top-5 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs transition-colors hover:border-slate-300 hover:text-[#111111]"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-3.5 w-3.5" />
              ) : (
                <ChevronLeft className="h-3.5 w-3.5" />
              )}
            </button>
            {renderNavContent(sidebarCollapsed, false)}
          </aside>
        </div>

        {/* Mobile Slide-Over Sidebar */}
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/35 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-64 max-w-[82vw] border-r border-slate-200 bg-white shadow-2xl">
              {renderNavContent(false, true)}
            </aside>
          </div>
        ) : null}

        {/* Main Content Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile-only compact header (Desktop stays completely clean like reference) */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md lg:hidden">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Abrir menú"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="truncate text-[15px] font-black tracking-[-0.02em] text-[#111111]">
                {resolvedTitle}
              </span>
              {isDevHost ? (
                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-black uppercase text-amber-800">
                  DEV
                </span>
              ) : null}
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white">
              {initials}
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 sm:px-7 sm:py-6">
            {children}
          </main>
        </div>
      </div>

      {/* Floating Bottom-Right Agentic Quick Button */}
      {mode === "live" && orgId ? (
        <AgenticCommandBar orgId={orgId} variant="fab" />
      ) : null}
    </div>
  );
}
