import { NextResponse } from "next/server";
import {
  formatPostAsMarkdown,
  getPublishedBlogPostBySlug,
} from "@/lib/blog/posts";

export const revalidate = 300;

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const post = await getPublishedBlogPostBySlug(slug);
  if (!post) {
    return new NextResponse("Not found", { status: 404 });
  }

  const markdown = formatPostAsMarkdown(post);
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
