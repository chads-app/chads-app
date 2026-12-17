import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";

function prefersMarkdown(acceptHeader: string | null): boolean {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();
  if (!lower.includes("text/markdown")) return false;
  if (!lower.includes("text/html")) return true;
  return lower.indexOf("text/markdown") < lower.indexOf("text/html");
}

function appendVaryAccept(response: NextResponse): NextResponse {
  const existing = response.headers.get("Vary");
  if (!existing) {
    response.headers.set("Vary", "Accept");
  } else if (!existing.toLowerCase().includes("accept")) {
    response.headers.set("Vary", `${existing}, Accept`);
  }
  return response;
}

function isNonProdHost(host: string): boolean {
  return (
    process.env.VERCEL_ENV === "preview" ||
    process.env.NEXT_PUBLIC_APP_ENV === "dev" ||
    host.startsWith("dev.") ||
    host.includes("-dev.")
  );
}

function attachNoIndexIfDev(
  response: NextResponse,
  host: string
): NextResponse {
  if (isNonProdHost(host)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return response;
}

/**
 * Multi-domain routing + Markdown negotiation for AI agents + Supabase Auth session refresh & guard.
 *
 * Performance rule: Public NFC capture routes (`/t/*`, `/claim/*`,
 * `/api/identity/link`, `/api/webhooks/*`, `/chads-pixel.js`) NEVER run
 * Supabase Auth checks so physical taps stay well under the <500ms budget.
 */
export async function middleware(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const pathname = request.nextUrl.pathname;

  const idDomain = (
    process.env.NEXT_PUBLIC_ID_DOMAIN ?? "id.chads.mx"
  ).toLowerCase();
  const appDomain = (
    process.env.NEXT_PUBLIC_APP_DOMAIN ?? "app.chads.mx"
  ).toLowerCase();
  const demoDomain = (
    process.env.NEXT_PUBLIC_DEMO_DOMAIN ?? "demo.chads.mx"
  ).toLowerCase();
  const adminDomain = (
    process.env.NEXT_PUBLIC_ADMIN_DOMAIN ?? "admin.chads.mx"
  ).toLowerCase();

  // Dedicated demo portal host:
  // 1) Always start at /demo/setup so the presenter picks the product & prepares client data
  // 2) Never expose internal Back Office /admin routes or public /register on the demo host
  if (host === demoDomain && pathname === "/") {
    return NextResponse.redirect(new URL("/demo/setup", request.url), 307);
  }
  if (host === demoDomain && pathname.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/demo/setup", request.url), 307);
  }
  if (host === demoDomain && pathname === "/register") {
    return NextResponse.redirect(
      new URL("/login?error=demo_chads_only", request.url),
      307
    );
  }

  // Dedicated internal Back Office host: land directly on /admin/orders (or login)
  // AND strictly block public self-registration (invite-only for @chads.mx team)
  if (host === adminDomain && pathname === "/") {
    return NextResponse.redirect(new URL("/admin/orders", request.url), 307);
  }
  if (host === adminDomain && pathname === "/register") {
    return NextResponse.redirect(
      new URL("/login?error=invite_only", request.url),
      307
    );
  }

  // Allow public single-use admin invitation links without forcing login first
  if (pathname.startsWith("/admin/invite/")) {
    return NextResponse.next();
  }

  // Keep B2B dashboard/auth routes off the public NFC capture host in production
  if (
    host === idDomain &&
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/activate") ||
      pathname.startsWith("/login") ||
      pathname.startsWith("/register") ||
      pathname.startsWith("/onboarding"))
  ) {
    const targetHost = pathname.startsWith("/admin") ? adminDomain : appDomain;
    const url = new URL(pathname, `https://${targetHost}`);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url, 308);
  }

  const isAuthManagedRoute =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/demo") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/activate") ||
    pathname.startsWith("/onboarding") ||
    pathname === "/login" ||
    pathname === "/register";

  // Markdown content negotiation for AI agents (Accept: text/markdown)
  // Covers homepage, blog, trust anchors, store, AND agent-friendly 404s!
  if (
    !isAuthManagedRoute &&
    !pathname.startsWith("/u/") &&
    !pathname.startsWith("/c/") &&
    !pathname.startsWith("/t/") &&
    !pathname.startsWith("/claim/") &&
    !pathname.startsWith("/auth/") &&
    !pathname.startsWith("/store/order/") &&
    !pathname.endsWith("/raw") &&
    pathname !== "/llms.txt" &&
    pathname !== "/llms-full.txt" &&
    pathname !== "/robots.txt" &&
    pathname !== "/sitemap.xml" &&
    pathname !== "/feed.xml"
  ) {
    if (prefersMarkdown(request.headers.get("accept"))) {
      const mdUrl = new URL("/api/agent-markdown", request.url);
      mdUrl.searchParams.set("path", pathname);
      return NextResponse.rewrite(mdUrl);
    }

    return attachNoIndexIfDev(appendVaryAccept(NextResponse.next()), host);
  }

  if (!isAuthManagedRoute) {
    return attachNoIndexIfDev(NextResponse.next(), host);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Allow local demo mode when Supabase env vars are not set yet
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request: { headers: request.headers },
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (
    !user &&
    (pathname.startsWith("/dashboard") ||
      pathname.startsWith("/demo") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/onboarding"))
  ) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Enforce @chads.mx corporate email domain on demo.chads.mx
  if (
    user &&
    host === demoDomain &&
    pathname !== "/login" &&
    !/^[^@\s]+@chads\.mx$/i.test(user.email ?? "")
  ) {
    return NextResponse.redirect(
      new URL("/login?error=demo_chads_only", request.url)
    );
  }

  if (user && (pathname === "/login" || pathname === "/register")) {
    if (host === demoDomain && !/^[^@\s]+@chads\.mx$/i.test(user.email ?? "")) {
      return response;
    }
    const target =
      host === adminDomain
        ? "/admin/orders"
        : host === demoDomain
          ? "/demo/setup"
          : "/dashboard";
    return NextResponse.redirect(new URL(target, request.url));
  }

  return attachNoIndexIfDev(response, host);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|chads-pixel\\.js|api/|t/|claim/|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|mp4|css|js|woff2?)$).*)",
  ],
};
