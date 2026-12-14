import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const isDevEnvironment =
    process.env.VERCEL_ENV === "preview" ||
    process.env.NEXT_PUBLIC_APP_ENV === "dev" ||
    (process.env.NEXT_PUBLIC_APP_DOMAIN ?? "").includes("-dev.");

  if (isDevEnvironment) {
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/",
        },
      ],
    };
  }

  const disallowPrivate = ["/admin", "/dashboard", "/api", "/onboarding"];

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/blog", "/store", "/llms.txt", "/llms-full.txt", "/feed.xml"],
        disallow: disallowPrivate,
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-Web",
          "PerplexityBot",
          "Google-Extended",
          "Googlebot",
          "Applebot",
        ],
        allow: ["/", "/blog", "/store", "/llms.txt", "/llms-full.txt", "/feed.xml"],
        disallow: disallowPrivate,
      },
    ],
    sitemap: "https://chads.mx/sitemap.xml",
    host: "https://chads.mx",
  };
}
