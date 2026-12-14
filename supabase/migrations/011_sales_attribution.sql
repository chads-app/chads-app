-- 011_sales_attribution.sql
-- Salesman UTM & sales_id attribution for orders and demo checkout links

alter table public.store_orders
  add column if not exists sales_id text,
  add column if not exists sales_rep_name text,
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text;

create index if not exists idx_store_orders_sales_id
  on public.store_orders (sales_id)
  where sales_id is not null;

create table if not exists public.demo_sales_links (
  id uuid primary key default gen_random_uuid(),
  sales_id text not null,
  sales_rep_name text,
  client_company text,
  client_contact text,
  client_phone text,
  plan_tier text not null default 'solo',
  utm_source text not null default 'chads_demo',
  utm_medium text not null default 'salesman',
  utm_campaign text,
  checkout_url text not null,
  delivery_channel text not null default 'copy',
  status text not null default 'sent',
  converted_order_id uuid references public.store_orders(id) on delete set null,
  converted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_demo_sales_links_sales_id
  on public.demo_sales_links (sales_id, created_at desc);

alter table public.demo_sales_links enable row level security;
