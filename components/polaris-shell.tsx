"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Contact2,
  CreditCard,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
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
  | "admin-blog"
  | "admin-team"
  | "plans"
  | "settings";

const DEFAULT_HEADER_TITLES: Record<PolarisNavKey, string> = {
  assistant: "Agente Chads",
  profile: "Mi Perfil Digital",
  "my-card": "Tarjetas NFC",
  crm: "Mi actividad",
  team: "Equipo B2B",
  overview: "Atribución Omni Chad",
  orders: "Pedidos & Envíos",
  "admin-blog": "Blog SEO / GEO",
  "admin-team": "Equipo Interno @chads.mx",
  plans: "Planes Chads",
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
  orgSlug,
  planTier = "omni",
  userEmail,
  mode,
  headerTitle,
  headerMeta,
  headerStatus = "Activo",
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
      activeNav === "admin-blog" ||
      activeNav === "admin-team" ||
      Boolean(userEmail?.toLowerCase().endsWith("@chads.mx")));

  const resolvedTitle = headerTitle ?? DEFAULT_HEADER_TITLES[activeNav];
  const resolvedMeta = headerMeta ?? orgSlug;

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
            ? `relative flex items-center rounded-xl bg-[#FFF5F0] py-2.5 text-[13px] font-bold text-[#111111] ring-1 ring-[#FFD6C2] transition-all ${
                collapsed ? "justify-center px-2" : "justify-between px-3"
              }`
            : `relative flex items-center rounded-xl py-2.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#111111] ${
                collapsed ? "justify-center px-2" : "justify-between px-3"
              }`
        }
      >
        <span className="flex items-center gap-2.5">
          <Icon
            className={
              isActive
                ? "h-4 w-4 shrink-0 text-[#FF5500]"
                : "h-4 w-4 shrink-0 text-slate-400"
            }
          />
          {!collapsed ? <span className="truncate">{label}</span> : null}
        </span>
        {!collapsed && locked ? (
          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        ) : null}
        {isActive ? (
          <span
            aria-hidden="true"
            className="absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full bg-[#FF5500]"
          />
        ) : null}
      </Link>
    );
  }

  function renderNavContent(collapsed: boolean) {
    return (
      <div className="flex h-full flex-col justify-between">
        <div>
          {/* Brand Row + Collapse Toggle */}
          <div
            className={`flex h-16 items-center border-b border-slate-200/80 ${
              collapsed ? "justify-center px-2" : "justify-between px-4"
            }`}
          >
            {collapsed ? (
              <button
                type="button"
                onClick={toggleSidebar}
                title="Expandir menú"
                aria-label="Expandir menú"
                className="group relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-slate-100"
              >
                <span className="group-hover:hidden">
                  <ChadsLogo variant="mark" size="sm" tone="badge" />
                </span>
                <PanelLeftOpen className="hidden h-4 w-4 text-[#FF5500] group-hover:block" />
              </button>
            ) : (
              <>
                <Link
                  href={plan.defaultRoute}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-w-0 items-center gap-2"
                >
                  <ChadsLogo variant="lockup" size="sm" />
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#111111] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FF5500]" />
                    {plan.shortName}
                  </span>
                </Link>

                {/* Desktop Collapse Button */}
                <button
                  type="button"
                  onClick={toggleSidebar}
                  title="Minimizar menú"
                  aria-label="Minimizar menú"
                  className="hidden rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#111111] lg:inline-flex"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>

                {/* Mobile Close Button */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
                  aria-label="Cerrar menú"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Clean Minimal Navigation */}
          <nav className={`space-y-1 py-4 ${collapsed ? "px-2" : "px-3"}`}>
            {!collapsed ? (
              <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                Tu espacio
              </p>
            ) : null}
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
                label: "Tarjetas NFC",
                Icon: CreditCard,
                locked: !canSolo,
              },
              collapsed
            )}
            {navItem(
              {
                key: "crm",
                href: "/dashboard/crm",
                label: "Mi actividad",
                Icon: Contact2,
                locked: !canCrm,
              },
              collapsed
            )}

            {canTeams || planTier === "teams" || planTier === "omni" ? (
              <>
                <div className="my-3 border-t border-slate-100" />
                {!collapsed ? (
                  <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">
                    Equipos &amp; Retail
                  </p>
                ) : null}
                {navItem(
                  {
                    key: "team",
                    href: "/dashboard/team",
                    label: "Equipo B2B",
                    Icon: Users,
                    locked: !canTeams,
                  },
                  collapsed
                )}
              </>
            ) : null}

            {canOmni || planTier === "omni" ? (
              <>
                {navItem(
                  {
                    key: "overview",
                    href: "/dashboard",
                    label: "Atribución Omni",
                    Icon: LayoutDashboard,
                    locked: !canOmni,
                  },
                  collapsed
                )}
                {canDev ? (
                  <Link
                    href="/dashboard/cards"
                    title={collapsed ? "$ chads dev" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center rounded-xl py-2.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#111111] ${
                      collapsed ? "justify-center px-2" : "justify-between px-3"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Terminal className="h-4 w-4 shrink-0 text-[#FF5500]" />
                      {!collapsed ? (
                        <span className="font-mono text-xs font-bold">
                          $ chads dev
                        </span>
                      ) : null}
                    </span>
                    {!collapsed ? (
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    ) : null}
                  </Link>
                ) : null}
              </>
            ) : null}

            {isAdminView ? (
              <>
                <div className="my-3 border-t border-slate-100" />
                {!collapsed ? (
                  <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.14em] text-[#FF5500]">
                    Back Office
                  </p>
                ) : null}
                {navItem(
                  {
                    key: "orders",
                    href: "/admin/orders",
                    label: "Pedidos & Envíos",
                    Icon: Package,
                  },
                  collapsed
                )}
                {navItem(
                  {
                    key: "admin-blog",
                    href: "/admin/blog",
                    label: "Blog SEO / GEO",
                    Icon: BookOpen,
                  },
                  collapsed
                )}
                {navItem(
                  {
                    key: "admin-team",
                    href: "/admin/team",
                    label: "Equipo @chads.mx",
                    Icon: ShieldCheck,
                  },
                  collapsed
                )}
              </>
            ) : null}

            <div className="my-3 border-t border-slate-100" />
            {navItem(
              {
                key: "settings",
                href: "/dashboard/settings",
                label: "Configuración",
                Icon: Settings,
              },
              collapsed
            )}
          </nav>
        </div>

        {/* Minimal Chads Action Footer */}
        <div
          className={`space-y-2 border-t border-slate-200/80 ${
            collapsed ? "p-2" : "p-3"
          }`}
        >
          <Link
            href={
              isDemoSession
                ? `/demo/acquire?plan=${planTier}`
                : `/store?plan=${planTier === "free" ? "solo" : planTier}`
            }
            title={
              collapsed
                ? isDemoSession
                  ? "Simular adquisición NFC"
                  : "Pedir tarjetas NFC"
                : undefined
            }
            onClick={() => setMobileMenuOpen(false)}
            className={`flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 text-[12px] font-bold text-[#111111] transition-colors hover:border-slate-300 hover:bg-slate-100 ${
              collapsed ? "justify-center px-2" : "justify-between px-3"
            }`}
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-3.5 w-3.5 shrink-0 text-[#FF5500]" />
              {!collapsed ? (
                <span>
                  {isDemoSession
                    ? "Simular adquisición NFC"
                    : "Pedir tarjetas NFC"}
                </span>
              ) : null}
            </span>
            {!collapsed ? (
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            ) : null}
          </Link>

          <Link
            href="/dashboard/plans"
            title={collapsed ? `Plan ${plan.shortName} · Mejorar` : undefined}
            onClick={() => setMobileMenuOpen(false)}
            className={
              activeNav === "plans"
                ? `flex items-center rounded-xl bg-[#FF5500] py-2.5 text-[12px] font-bold text-white shadow-[0_8px_20px_-6px_rgba(255,85,0,0.6)] ${
                    collapsed ? "justify-center px-2" : "justify-between px-3"
                  }`
                : `flex items-center rounded-xl bg-[#111111] py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-black ${
                    collapsed ? "justify-center px-2" : "justify-between px-3"
                  }`
            }
          >
            <span className="flex items-center gap-2">
              <Sparkles
                className={
                  activeNav === "plans"
                    ? "h-3.5 w-3.5 shrink-0 text-white"
                    : "h-3.5 w-3.5 shrink-0 text-[#FF5500]"
                }
              />
              {!collapsed ? (
                <span>Plan {plan.shortName} · Mejorar</span>
              ) : null}
            </span>
            {!collapsed ? (
              <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />
            ) : null}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-blueprint-subtle flex min-h-screen flex-col font-lato text-[#111111]">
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
        {/* Desktop Crisp-White Left Sidebar (collapsible to icon rail) */}
        <aside
          className={`hidden shrink-0 border-r border-slate-200/80 bg-white transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
            sidebarCollapsed ? "w-[72px]" : "w-[244px]"
          }`}
        >
          {renderNavContent(sidebarCollapsed)}
        </aside>

        {/* Mobile Slide-Over Sidebar */}
        {mobileMenuOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/35 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-64 max-w-[82vw] border-r border-slate-200 bg-white shadow-2xl">
              {renderNavContent(false)}
            </aside>
          </div>
        ) : null}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Ultra-Clean Contextual Top Header Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
                aria-label="Abrir menú"
              >
                <Menu className="h-5 w-5" />
              </button>

              {sidebarCollapsed ? (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  title="Expandir menú lateral"
                  aria-label="Expandir menú lateral"
                  className="hidden rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#111111] lg:inline-flex"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              ) : null}

              <span className="truncate text-[15px] font-black tracking-[-0.02em] text-[#111111]">
                {resolvedTitle}
              </span>

              {resolvedMeta ? (
                <>
                  <span className="hidden text-slate-300 sm:inline">·</span>
                  <span className="hidden truncate font-mono text-[12px] text-slate-500 sm:inline">
                    {resolvedMeta}
                  </span>
                </>
              ) : null}

              {isDevHost ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-amber-800 ring-1 ring-amber-300">
                  PRUEBAS · DEV
                </span>
              ) : null}

              {headerStatus ? (
                <>
                  <span className="hidden text-slate-300 md:inline">·</span>
                  <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/70 md:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {headerStatus}
                  </span>
                </>
              ) : null}
            </div>

            {/* Right Agentic Command Bar + User Avatar + Org Name + Clean Salir */}
            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              {mode === "live" && orgId ? (
                <AgenticCommandBar orgId={orgId} />
              ) : null}

              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-[11px] font-black text-white ring-2 ring-[#FF5500]/20">
                  {initials}
                </div>
                <span className="hidden text-[13px] font-bold text-[#111111] sm:inline">
                  {orgName}
                </span>
              </div>

              {mode === "live" ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-[#111111] disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5 sm:hidden" />
                  <span>{loggingOut ? "..." : "Salir"}</span>
                </button>
              ) : null}
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
