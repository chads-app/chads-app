"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type OAuthProvider = "google" | "azure" | "apple";

interface SocialAuthButtonsProps {
  mode: "login" | "register";
  nextPath?: string;
  onError?: (message: string) => void;
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.64v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.9z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.12A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.61H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.12z"
      />
      <path
        fill="#EA4335"
        d="M12 4.78c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.12C6.23 6.89 8.88 4.78 12 4.78z"
      />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 23 23" aria-hidden="true">
      <path fill="#F25022" d="M1 1h10v10H1z" />
      <path fill="#7FBA00" d="M12 1h10v10H12z" />
      <path fill="#00A4EF" d="M1 12h10v10H1z" />
      <path fill="#FFB900" d="M12 12h10v10H12z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0 fill-current"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

export function SocialAuthButtons({
  mode,
  nextPath = "/dashboard",
  onError,
}: SocialAuthButtonsProps) {
  const [loadingProvider, setLoadingProvider] = useState<OAuthProvider | null>(
    null
  );
  const enableApple = process.env.NEXT_PUBLIC_ENABLE_APPLE_AUTH === "true";
  const verb = mode === "register" ? "Registrarse" : "Continuar";

  async function handleOAuth(provider: OAuthProvider) {
    setLoadingProvider(provider);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", nextPath);

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: callbackUrl.toString(),
          scopes: provider === "azure" ? "email openid profile" : undefined,
        },
      });

      if (error) {
        onError?.(
          error.message.includes("Unsupported provider") ||
            error.message.includes("not enabled")
            ? `El proveedor ${provider === "azure" ? "Microsoft" : provider} aún no está habilitado en tu proyecto de Supabase Auth.`
            : error.message
        );
        setLoadingProvider(null);
      }
    } catch {
      onError?.("No se pudo iniciar la autenticación externa. Intenta de nuevo.");
      setLoadingProvider(null);
    }
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => handleOAuth("google")}
        disabled={loadingProvider !== null}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-polaris-borderStrong bg-white px-4 py-2.5 text-xs font-semibold text-polaris-ink shadow-sm transition-colors hover:bg-polaris-canvas disabled:opacity-60"
      >
        <GoogleIcon />
        {loadingProvider === "google"
          ? "Redirigiendo a Google..."
          : `${verb} con Google`}
      </button>

      <button
        type="button"
        onClick={() => handleOAuth("azure")}
        disabled={loadingProvider !== null}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-polaris-borderStrong bg-white px-4 py-2.5 text-xs font-semibold text-polaris-ink shadow-sm transition-colors hover:bg-polaris-canvas disabled:opacity-60"
      >
        <MicrosoftIcon />
        {loadingProvider === "azure"
          ? "Redirigiendo a Microsoft..."
          : `${verb} con Microsoft`}
      </button>

      {enableApple ? (
        <button
          type="button"
          onClick={() => handleOAuth("apple")}
          disabled={loadingProvider !== null}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-zinc-900 bg-black px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-zinc-900 disabled:opacity-60"
        >
          <AppleIcon />
          {loadingProvider === "apple"
            ? "Redirigiendo a Apple..."
            : `${verb} con Apple`}
        </button>
      ) : null}
    </div>
  );
}
