import { NextResponse } from "next/server";
import { formatPostAsMarkdown, getPublishedBlogPosts } from "@/lib/blog/posts";

export const revalidate = 300;

export async function GET() {
  const posts = await getPublishedBlogPosts();
  const sections = posts.map((post) => formatPostAsMarkdown(post));

  const body = [
    "# chads.mx — Base de conocimiento completa (llms-full.txt)",
    "",
    "Plataforma en México para tarjetas digitales, hardware NFC (tarjetas, llaveros y Mini Tótem), CRM y atribución de ventas entre tienda física y e-commerce (Shopify y Tiendanube).",
    "",
    "---",
    "",
    ...sections.flatMap((section) => [section, "", "---", ""]),
  ].join("\n");

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
