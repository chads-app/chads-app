import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const projectRoot = path.resolve(import.meta.dirname, "..");
const envPath = path.resolve(projectRoot, ".env.local");
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error("Missing Supabase URL or service key in .env.local");
  process.exit(1);
}

// Extract SEED_BLOG_POSTS cleanly by reading TS source with Node's native strip-types support
const seedModuleUrl = new URL(
  `file://${path.resolve(projectRoot, "lib/blog/seed-posts.ts")}`
);
const { SEED_BLOG_POSTS } = await import(seedModuleUrl.href);

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const rows = SEED_BLOG_POSTS.map((p) => ({
  slug: p.slug,
  title: p.title,
  subtitle: p.subtitle,
  category: p.category,
  quick_answer: p.quick_answer,
  content_md: p.content_md,
  faqs: p.faqs,
  keywords: p.keywords,
  author_name: p.author_name,
  reading_time_min: p.reading_time_min,
  cta_plan: p.cta_plan,
  published: true,
  published_at: p.published_at,
}));

const { data, error } = await supabase
  .from("blog_posts")
  .upsert(rows, { onConflict: "slug" })
  .select("slug, title");

if (error) {
  console.error("✗ Failed seeding blog_posts:", error.message);
  process.exit(1);
}

console.log(`✓ Seeded ${data.length} GEO blog posts successfully:`);
for (const row of data) {
  console.log(`  - /blog/${row.slug}`);
}
