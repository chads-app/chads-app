-- ============================================================================
-- Chads — Migration 010: Agentic SEO & GEO Blog (`public.blog_posts`)
-- Additive, idempotent migration
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.blog_posts (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique,
  title            text not null,
  subtitle         text,
  category         text not null default 'Guías',
  quick_answer     text not null,
  content_md       text not null,
  faqs             jsonb not null default '[]'::jsonb,
  keywords         text[] not null default '{}'::text[],
  author_name      text not null default 'Equipo Chads',
  reading_time_min integer not null default 5,
  cta_plan         text not null default 'solo'
    check (cta_plan in ('free', 'solo', 'teams', 'omni')),
  published        boolean not null default true,
  published_at     timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_blog_posts_published
  on public.blog_posts (published, published_at desc);

drop trigger if exists trg_blog_posts_updated_at on public.blog_posts;
create trigger trg_blog_posts_updated_at
  before update on public.blog_posts
  for each row execute function public.set_updated_at();

alter table public.blog_posts enable row level security;

drop policy if exists "Public can read published blog posts" on public.blog_posts;
create policy "Public can read published blog posts"
  on public.blog_posts
  for select
  to anon, authenticated
  using (published = true);
