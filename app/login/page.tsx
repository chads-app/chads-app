import { headers } from "next/headers";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [{ next, error }, hdrs] = await Promise.all([searchParams, headers()]);
  const host = (hdrs.get("host") ?? "").split(":")[0].toLowerCase();
  const demoDomain = (
    process.env.NEXT_PUBLIC_DEMO_DOMAIN ?? "demo.chads.mx"
  ).toLowerCase();
  const adminDomain = (
    process.env.NEXT_PUBLIC_ADMIN_DOMAIN ?? "admin.chads.mx"
  ).toLowerCase();

  const isDemoHost = host === demoDomain;
  const isAdminHost = host === adminDomain;

  const defaultNext = isAdminHost
    ? "/admin/orders"
    : isDemoHost
      ? "/demo/setup"
      : "/dashboard";
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//") ? next : defaultNext;

  const initialError =
    error === "invite_only"
      ? "El Back Office admin.chads.mx es exclusivo para el equipo interno @chads.mx y el registro es únicamente por invitación."
      : error === "demo_chads_only"
        ? "El entorno Demo es exclusivo para el equipo comercial de Chads. Ingresa con tu correo corporativo @chads.mx."
        : error === "oauth_failed" || error === "oauth_missing_code"
          ? "No pudimos completar el inicio de sesión con el proveedor externo. Intenta nuevamente."
          : null;

  return (
    <LoginClient
      nextPath={safeNext}
      initialError={initialError}
      isDemoHost={isDemoHost}
      isAdminHost={isAdminHost}
    />
  );
}
