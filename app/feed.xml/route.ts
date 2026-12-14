import { NextResponse } from "next/server";
import { getPublishedBlogPosts } from "@/lib/blog/posts";

export const revalidate = 300;

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const posts = await getPublishedBlogPosts();

  const itemsXml = posts
    .map(
      (post) => `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>https://chads.mx/blog/${escapeXml(post.slug)}</link>
      <guid isPermaLink="true">https://chads.mx/blog/${escapeXml(post.slug)}</guid>
      <pubDate>${new Date(post.published_at).toUTCString()}</pubDate>
      <category>${escapeXml(post.category)}</category>
      <description>${escapeXml(post.quick_answer)}</description>
    </item>`
    )
    .join("\n");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Blog de chads.mx</title>
    <link>https://chads.mx/blog</link>
    <atom:link href="https://chads.mx/feed.xml" rel="self" type="application/rss+xml" />
    <description>Guías de tarjetas NFC, análisis de costos en México, equipos B2B y atribución retail omnicanal.</description>
    <language>es-MX</language>
${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(rss, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
