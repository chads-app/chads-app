"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import type { PlanTier } from "@/lib/plans/entitlements";
import {
  readClientDemoBrief,
  type DemoClientBrief,
} from "@/lib/demo/brief";

export const DEMO_TOUR_STORAGE_KEY = "chads_demo_tour_state_v1";
export const DEMO_TOUR_EVENT = "chads-demo-tour-change";

export interface DemoTourState {
  active: boolean;
  stepIndex: number;
}

export interface DemoTourStep {
  id: string;
  stage: string;
  route: string;
  selector: string;
  title: string;
  description: string;
  actionHint: string;
}

export function saveDemoTourState(next: DemoTourState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_TOUR_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(DEMO_TOUR_EVENT, { detail: next }));
  } catch {
    // ignore
  }
}

export function loadDemoTourState(): DemoTourState {
  if (typeof window === "undefined") return { active: false, stepIndex: 0 };
  try {
    const raw = window.localStorage.getItem(DEMO_TOUR_STORAGE_KEY);
    if (!raw) return { active: false, stepIndex: 0 };
    const parsed = JSON.parse(raw) as Partial<DemoTourState>;
    return {
      active: Boolean(parsed.active),
      stepIndex:
        typeof parsed.stepIndex === "number" && parsed.stepIndex >= 0
          ? parsed.stepIndex
          : 0,
    };
  } catch {
    return { active: false, stepIndex: 0 };
  }
}

/**
 * Product-specific guided onboarding starting directly at the chosen product's
 * initial configuration screen (NOT acquisition) and ending with the UTM close CTA.
 */
export function buildDemoTourSteps(
  planTier: PlanTier,
  brief: DemoClientBrief | null,
  orgName?: string
): DemoTourStep[] {
  const company = brief?.companyName || orgName || "tu negocio";
  const contact = brief?.contactName || "tu equipo";
  const platformLabel =
    brief?.ecommercePlatform === "tiendanube" ? "Tiendanube" : "Shopify";

  const steps: DemoTourStep[] = [];

  if (planTier === "free") {
    steps.push(
      {
        id: "free-profile-editor",
        stage: "Chad Free · Tu Perfil",
        route: "/dashboard/profile",
        selector: '[data-tour="profile-editor"]',
        title: "1. Configura tu tarjeta digital en segundos",
        description: `Edita foto, banner (degradado, sólido o imagen), datos de contacto, agenda y enlaces de ${contact} en ${company}. Todo se actualiza al instante sin volver a imprimir papel.`,
        actionHint: "Prueba cambiar el banner o cualquier campo del perfil aquí mismo.",
      },
      {
        id: "free-profile-preview",
        stage: "Chad Free · Vista Previa",
        route: "/dashboard/profile",
        selector: '[data-tour="profile-preview"]',
        title: "2. Experiencia completa en Móvil, Tablet y Web",
        description:
          "En celular todo cabe en una sola pantalla para guardar tu contacto vCard en 1 toque; en computadora y tablet se adapta con tu código QR listo para escanear.",
        actionHint: "Alterna entre Móvil, Tablet y Web para ver cómo lucirá tu tarjeta.",
      }
    );
  } else if (planTier === "solo") {
    steps.push(
      {
        id: "solo-card",
        stage: "Chad Solo · Tarjeta NFC",
        route: "/dashboard/my-card",
        selector: '[data-tour="solo-card-visual"]',
        title: "1. Controla tu tarjeta o llavero NFC",
        description: `Elige al instante qué pasa cuando alguien acerca su celular a la tarjeta NFC de ${contact}: abrir tu perfil, descargar tu contacto directo o abrir tu WhatsApp.`,
        actionHint: "Cambia el acabado o el modo de escaneo para probarlo en vivo.",
      },
      {
        id: "solo-profile-editor",
        stage: "Chad Solo · Perfil Digital",
        route: "/dashboard/profile",
        selector: '[data-tour="profile-editor"]',
        title: "2. Personaliza tu identidad digital",
        description: `Ajusta tu banner, colores de ${company}, agenda de citas y botones de contacto sin tener que cambiar ni reimprimir tu tarjeta física.`,
        actionHint: "Actualiza cualquier campo y ve cómo se guarda automáticamente.",
      },
      {
        id: "solo-profile-preview",
        stage: "Chad Solo · Vista Previa",
        route: "/dashboard/profile",
        selector: '[data-tour="profile-preview"]',
        title: "3. Así verán tu perfil tus clientes",
        description:
          "Al tocar tu tarjeta NFC, tus contactos guardan tu número en 1 toque, agendan reunión contigo o te dejan sus datos sin instalar ninguna app.",
        actionHint: "Alterna entre Móvil, Tablet y Web.",
      },
      {
        id: "solo-crm",
        stage: "Chad Solo · Mi actividad",
        route: "/dashboard/crm",
        selector: '[data-tour="crm-pipeline"]',
        title: "4. Todo tu seguimiento en Mi actividad",
        description: `Visualiza y registra notas, llamadas, WhatsApp, correos, citas y tareas de ${company} en Feed, Contactos o Pipeline — y abre la ficha 360° de cualquier cliente.`,
        actionHint: "Alterna entre Actividad, Contactos y Pipeline o registra una nota.",
      },
      {
        id: "solo-simulate",
        stage: "Chad Solo · Prueba en vivo",
        route: "/dashboard/crm",
        selector: '[data-tour="demo-simulate-btn"]',
        title: "5. Prueba un toque NFC en vivo",
        description: `Presiona este botón para simular un toque real en tu tarjeta NFC y ver cómo llega un nuevo contacto al CRM de ${company} al instante.`,
        actionHint: "Haz clic en el botón destacado arriba.",
      }
    );
  } else if (planTier === "teams") {
    steps.push(
      {
        id: "teams-workspace",
        stage: "Chad Teams · Flota B2B",
        route: "/dashboard/team",
        selector: '[data-tour="team-workspace"]',
        title: "1. Administra las tarjetas de tu equipo en 1 clic",
        description: `Controla las tarjetas y llaveros NFC de todo el equipo comercial de ${company}. Si rota un vendedor, reasignas su tarjeta al nuevo ejecutivo sin volver a imprimir nada.`,
        actionHint: "Explora Nueva tarjeta, Agregar vendedor y la reasignación en 1 clic.",
      },
      {
        id: "teams-crm",
        stage: "Chad Teams · Mi actividad",
        route: "/dashboard/crm",
        selector: '[data-tour="crm-pipeline"]',
        title: "2. Toda la actividad de tu equipo en un solo lugar",
        description: `Contactos capturados, notas, llamadas, reuniones y tareas de ${company} centralizados en Feed, Contactos y Pipeline.`,
        actionHint: "Explora Actividad, Contactos y Pipeline o abre la ficha 360° de un cliente.",
      },
      {
        id: "teams-simulate",
        stage: "Chad Teams · Prueba en vivo",
        route: "/dashboard/crm",
        selector: '[data-tour="demo-simulate-btn"]',
        title: "3. Prueba una captura NFC en tiempo real",
        description:
          "Haz clic aquí para simular un toque NFC de tu equipo y ver cómo entra un nuevo prospecto automáticamente a tu CRM.",
        actionHint: "Presiona el botón destacado arriba.",
      }
    );
  } else {
    // Chads Enterprise
    steps.push(
      {
        id: "omni-kpis",
        stage: "Chads Enterprise · Atribución en Tienda",
        route: "/dashboard",
        selector: '[data-tour="omni-kpis"]',
        title: "1. Conecta tus tiendas físicas con tu tienda online",
        description: `Mide cada toque en tarjetas y Mini Tótems en las sucursales de ${company}: contactos capturados, ventas atribuidas en ${platformLabel} y comisiones por vendedor.`,
        actionHint: "Recorre los 4 indicadores principales de atribución en tiempo real.",
      },
      {
        id: "omni-simulate",
        stage: "Chads Enterprise · Prueba en vivo",
        route: "/dashboard",
        selector: '[data-tour="demo-simulate-btn"]',
        title: "2. Simula una venta online atribuida",
        description: `Haz clic aquí para simular un toque en tienda + compra en ${platformLabel} y ver cómo suben las ventas y comisiones de ${company} al instante.`,
        actionHint: "Presiona el botón destacado arriba para verlo en acción.",
      },
      {
        id: "omni-profile",
        stage: "Chads Enterprise · Experiencia Móvil",
        route: "/dashboard/profile",
        selector: '[data-tour="profile-preview"]',
        title: "3. Identidad digital unificada de tu marca",
        description: `Además de la atribución en piso de venta, el equipo de ${company} cuenta con perfiles digitales con tu color y marca oficial.`,
        actionHint: "Alterna entre Móvil, Tablet y Web.",
      }
    );
  }

  const lastRoute = steps[steps.length - 1]?.route ?? "/dashboard/profile";

  steps.push({
    id: "acquire-utm-close",
    stage: "¡Todo listo!",
    route: lastRoute,
    selector: '[data-tour="demo-acquire-utm-btn"]',
    title: `${steps.length + 1}. ¿Estás listo? Dale clic y adquiere tu Chad`,
    description: `Ya viste lo simple que es llevar ${company} al siguiente nivel con Chads. Haz clic en "Adquirir producto" para configurar tu plan y empezar hoy mismo.`,
    actionHint: 'Dale clic a "Adquirir producto" arriba a la derecha.',
  });

  steps.push({
    id: "switch-products",
    stage: "Explora más soluciones",
    route: lastRoute,
    selector: '[data-tour="demo-product-switcher"]',
    title: `${steps.length + 1}. ¿Quieres explorar otro plan de Chads?`,
    description: `Selecciona cualquier otro producto aquí arriba y verás cómo funcionaría para ${company} con tu misma información.`,
    actionHint: "Elige otro producto arriba o pulsa Finalizar guía.",
  });

  return steps;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function DemoGuidedTour({
  isDemoSession,
  currentPlan,
  orgName,
}: {
  isDemoSession: boolean;
  currentPlan: PlanTier;
  orgName?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [tourState, setTourState] = useState<DemoTourState>({
    active: false,
    stepIndex: 0,
  });
  const [brief, setBrief] = useState<DemoClientBrief | null>(null);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const steps = useMemo(
    () => buildDemoTourSteps(currentPlan, brief, orgName),
    [currentPlan, brief, orgName]
  );

  const safeIndex = Math.min(
    Math.max(0, tourState.stepIndex),
    Math.max(0, steps.length - 1)
  );
  const currentStep = steps[safeIndex];

  useEffect(() => {
    if (!isDemoSession) return;
    setBrief(readClientDemoBrief());
    setTourState(loadDemoTourState());

    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<DemoTourState>).detail;
      if (detail) {
        setBrief(readClientDemoBrief());
        setTourState(detail);
      }
    };
    window.addEventListener(DEMO_TOUR_EVENT, handleCustom);
    return () => window.removeEventListener(DEMO_TOUR_EVENT, handleCustom);
  }, [isDemoSession, pathname, currentPlan]);

  const measureTarget = useCallback(() => {
    if (!tourState.active || !currentStep) {
      setRect(null);
      return;
    }

    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el = document.querySelector<HTMLElement>(currentStep.selector);
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }

    const pad = 8;
    const top = Math.max(4, r.top - pad);
    const left = Math.max(4, r.left - pad);
    const width = Math.min(window.innerWidth - left - 4, r.width + pad * 2);
    const height = Math.min(window.innerHeight - top - 4, r.height + pad * 2);

    setRect({ top, left, width, height });
  }, [tourState.active, currentStep]);

  useEffect(() => {
    if (!isDemoSession || !tourState.active || !currentStep) {
      setRect(null);
      return;
    }

    const targetPath = currentStep.route.split("?")[0];
    if (pathname !== targetPath) {
      setRect(null);
      router.push(currentStep.route);
      return;
    }

    let cancelled = false;
    let attempts = 0;

    const locateAndScroll = () => {
      if (cancelled) return;
      const el = document.querySelector<HTMLElement>(currentStep.selector);
      if (el) {
        const r = el.getBoundingClientRect();
        const outOfView = r.top < 110 || r.bottom > window.innerHeight - 40;
        if (outOfView) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        measureTarget();
        setTimeout(() => {
          if (!cancelled) measureTarget();
        }, 350);
        return;
      }
      attempts += 1;
      if (attempts < 12) {
        setTimeout(locateAndScroll, 180);
      } else {
        setRect(null);
      }
    };

    const timer = setTimeout(locateAndScroll, 120);
    window.addEventListener("scroll", measureTarget, true);
    window.addEventListener("resize", measureTarget);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("scroll", measureTarget, true);
      window.removeEventListener("resize", measureTarget);
    };
  }, [
    isDemoSession,
    tourState.active,
    currentStep,
    pathname,
    router,
    measureTarget,
  ]);

  const goToStep = useCallback(
    (nextIndex: number) => {
      if (nextIndex < 0) return;
      if (nextIndex >= steps.length) {
        saveDemoTourState({ active: false, stepIndex: 0 });
        return;
      }
      saveDemoTourState({ active: true, stepIndex: nextIndex });
    },
    [steps.length]
  );

  const closeTour = useCallback(() => {
    saveDemoTourState({ active: false, stepIndex: safeIndex });
  }, [safeIndex]);

  useEffect(() => {
    if (!isDemoSession || !tourState.active) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isTyping = tag === "input" || tag === "textarea" || tag === "select";
      if (e.key === "Escape") {
        closeTour();
      } else if (!isTyping && e.key === "ArrowRight") {
        e.preventDefault();
        goToStep(safeIndex + 1);
      } else if (!isTyping && e.key === "ArrowLeft" && safeIndex > 0) {
        e.preventDefault();
        goToStep(safeIndex - 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDemoSession, tourState.active, safeIndex, goToStep, closeTour]);

  if (!isDemoSession || !tourState.active || !currentStep) {
    return null;
  }

  const cardWidth = Math.min(390, viewport.width - 24);
  const estimatedHeight = 250;
  let cardTop = Math.max(96, (viewport.height - estimatedHeight) / 2);
  let cardLeft = Math.max(12, (viewport.width - cardWidth) / 2);

  if (rect) {
    const spaceBelow = viewport.height - (rect.top + rect.height);
    const spaceAbove = rect.top;
    const spaceRight = viewport.width - (rect.left + rect.width);
    const spaceLeft = rect.left;

    if (spaceBelow >= estimatedHeight + 20) {
      cardTop = rect.top + rect.height + 16;
      cardLeft = Math.min(
        Math.max(12, rect.left + rect.width / 2 - cardWidth / 2),
        viewport.width - cardWidth - 12
      );
    } else if (spaceAbove >= estimatedHeight + 20) {
      cardTop = Math.max(16, rect.top - estimatedHeight - 16);
      cardLeft = Math.min(
        Math.max(12, rect.left + rect.width / 2 - cardWidth / 2),
        viewport.width - cardWidth - 12
      );
    } else if (spaceRight >= cardWidth + 24) {
      cardTop = Math.min(
        Math.max(88, rect.top),
        viewport.height - estimatedHeight - 16
      );
      cardLeft = rect.left + rect.width + 16;
    } else if (spaceLeft >= cardWidth + 24) {
      cardTop = Math.min(
        Math.max(88, rect.top),
        viewport.height - estimatedHeight - 16
      );
      cardLeft = Math.max(12, rect.left - cardWidth - 16);
    } else {
      cardTop = Math.max(88, viewport.height - estimatedHeight - 20);
      cardLeft = Math.max(12, viewport.width - cardWidth - 20);
    }
  }

  const isLastStep = safeIndex === steps.length - 1;
  const progressPct = Math.round(((safeIndex + 1) / steps.length) * 100);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[70] font-lato"
      role="dialog"
      aria-modal="false"
      aria-label="Guía interactiva paso a paso de la demo"
    >
      {rect ? (
        <>
          <div
            className="pointer-events-auto fixed left-0 right-0 top-0 bg-[#0B0F19]/78 backdrop-blur-[1.5px] transition-all duration-300"
            style={{ height: `${Math.max(0, rect.top)}px` }}
            onClick={closeTour}
          />
          <div
            className="pointer-events-auto fixed bottom-0 left-0 right-0 bg-[#0B0F19]/78 backdrop-blur-[1.5px] transition-all duration-300"
            style={{ top: `${rect.top + rect.height}px` }}
            onClick={closeTour}
          />
          <div
            className="pointer-events-auto fixed left-0 bg-[#0B0F19]/78 backdrop-blur-[1.5px] transition-all duration-300"
            style={{
              top: `${rect.top}px`,
              height: `${rect.height}px`,
              width: `${Math.max(0, rect.left)}px`,
            }}
            onClick={closeTour}
          />
          <div
            className="pointer-events-auto fixed right-0 bg-[#0B0F19]/78 backdrop-blur-[1.5px] transition-all duration-300"
            style={{
              top: `${rect.top}px`,
              height: `${rect.height}px`,
              left: `${rect.left + rect.width}px`,
            }}
            onClick={closeTour}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-2xl border-2 border-[#FF5500] shadow-[0_0_0_4px_rgba(255,85,0,0.22),0_0_36px_rgba(255,85,0,0.45)] transition-all duration-300"
            style={{
              top: `${rect.top}px`,
              left: `${rect.left}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
            }}
          />
        </>
      ) : (
        <div
          className="pointer-events-auto fixed inset-0 bg-[#0B0F19]/75 backdrop-blur-[2px]"
          onClick={closeTour}
        />
      )}

      <div
        className="pointer-events-auto fixed z-[75] overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_64px_-16px_rgba(0,0,0,0.55)] transition-all duration-300"
        style={{
          top: `${cardTop}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
        }}
      >
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-[#FF5500] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5F0] px-2.5 py-0.5 text-[11px] font-black text-[#FF5500] ring-1 ring-[#FFD6C2]">
                <Sparkles className="h-3 w-3" />
                {currentStep.stage}
              </span>
              <span className="text-[11.5px] font-bold text-slate-400">
                Paso {safeIndex + 1} de {steps.length}
              </span>
            </div>

            <button
              type="button"
              onClick={closeTour}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#111111]"
              aria-label="Cerrar guía"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h3 className="mt-3 text-[17px] font-black leading-snug tracking-[-0.015em] text-[#111111]">
            {currentStep.title}
          </h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
            {currentStep.description}
          </p>

          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F8FAFC] px-3 py-2 text-[12px] text-slate-700 ring-1 ring-slate-200/80">
            <MousePointerClick className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF5500]" />
            <span>{currentStep.actionHint}</span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              {safeIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => goToStep(safeIndex - 1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-bold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Anterior</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={closeTour}
                  className="rounded-xl px-2.5 py-2 text-[12px] font-bold text-slate-400 hover:text-slate-700"
                >
                  Saltar guía
                </button>
              )}

              {safeIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => goToStep(0)}
                  title="Reiniciar desde el paso 1"
                  className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#111111]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => goToStep(safeIndex + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5500] px-4 py-2 text-[13px] font-black text-white shadow-[0_10px_24px_-8px_rgba(255,85,0,0.7)] transition-all hover:bg-[#C2410C]"
            >
              {isLastStep ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Finalizar guía</span>
                </>
              ) : (
                <>
                  <span>Siguiente paso</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
