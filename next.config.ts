import type { NextConfig } from "next";

const BASE_SECURITY_HEADERS = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: BASE_SECURITY_HEADERS,
      },
      // Ensure Vercel CDN caches HTML and Markdown representations separately (RFC 9110)
      ...[
        "/",
        "/blog",
        "/blog/:path*",
        "/about",
        "/contact",
        "/privacy",
        "/store",
      ].map((source) => ({
        source,
        headers: [
          {
            key: "Vary",
            value: "Accept",
          },
        ],
      })),
      // Least privilege: allow camera & GPS exclusively on Chad Teams mobile field card routes
      {
        source: "/c/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value:
              "camera=(self), microphone=(), geolocation=(self), payment=(), usb=()",
          },
        ],
      },
      // Long-lived immutable caching for optimized storytelling loop video & blog covers
      {
        source: "/chad-story.mp4",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/blog/:file*.jpg",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
