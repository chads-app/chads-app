import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getInternalAdminSession } from "@/lib/admin/internal-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AdminBlogClient } from "./admin-blog-client";

export const dynamic = "force-dynamic";

export default async function AdminBlogPage() {
  const ssr = await createSupabaseServerClient();
  const {
    data: { user },
  } = await ssr.auth.getUser();

  if (!user) {
    redirect("/login?next=/admin/blog");
  }

  const internalSession = await getInternalAdminSession();
  if (!internalSession) {
    return (
      <div className="bg-blueprint-grid flex min-h-screen flex-col items-center justify-center px-4 font-lato text-[#111111]">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-black text-[#111111]">
            Acceso exclusivo para equipo @chads.mx
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            El gestor de blog SEO/GEO está restringido a administradores
            internos autorizados.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-xl bg-[#111111] px-4 py-2 text-xs font-bold text-white hover:bg-black"
          >
            Volver a mi panel
          </Link>
        </div>
      </div>
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: posts } = await supabase
    .from("blog_posts")
    .select("*")
    .order("published_at", { ascending: false });

  return (
    <AdminBlogClient
      userEmail={internalSession.email}
      initialPosts={posts ?? []}
    />
  );
}
