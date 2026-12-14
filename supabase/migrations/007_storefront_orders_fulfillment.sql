-- ============================================================================
-- Chads — Migration 007: Native Storefront Orders, Ecart Pay & Envia Fulfillment
-- Additive, idempotent migration on public.store_orders
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.store_orders (
  id                     uuid primary key default gen_random_uuid(),
  order_number           text not null unique,
  org_id                 uuid references public.organizations(id) on delete set null,
  customer_name          text not null check (char_length(trim(customer_name)) between 2 and 120),
  customer_email         text not null check (char_length(trim(customer_email)) between 3 and 160),
  customer_phone         text not null check (char_length(trim(customer_phone)) between 8 and 24),
  customer_company       text,
  customer_rfc           text,
  plan_tier              text not null default 'solo'
    check (plan_tier in ('free', 'solo', 'teams', 'omni')),
  items                  jsonb not null default '[]'::jsonb,
  subtotal_mxn           numeric(12, 2) not null default 0 check (subtotal_mxn >= 0),
  shipping_mxn           numeric(12, 2) not null default 0 check (shipping_mxn >= 0),
  total_mxn              numeric(12, 2) not null default 0 check (total_mxn >= 0),
  currency               text not null default 'MXN',
  payment_provider       text not null default 'ecartpay',
  payment_status         text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  ecart_pay_order_id     text,
  ecart_pay_checkout_url text,
  fulfillment_status     text not null default 'pending_payment'
    check (fulfillment_status in ('pending_payment', 'to_encode', 'encoded', 'shipped', 'delivered', 'cancelled')),
  shipping_address       jsonb not null default '{}'::jsonb,
  envia_carrier          text,
  envia_service          text,
  envia_tracking_number  text,
  envia_label_url        text,
  provisioned_tag_codes  text[] not null default '{}',
  notes                  text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists idx_store_orders_created_at
  on public.store_orders (created_at desc);

create index if not exists idx_store_orders_fulfillment_status
  on public.store_orders (fulfillment_status, created_at desc);

create index if not exists idx_store_orders_customer_email
  on public.store_orders (lower(customer_email));

drop trigger if exists trg_store_orders_updated_at on public.store_orders;
create trigger trg_store_orders_updated_at
  before update on public.store_orders
  for each row execute function public.set_updated_at();

-- Strict RLS: NO direct anon reads/writes; API routes enforce admin/session access via service_role
alter table public.store_orders enable row level security;

drop policy if exists "store_orders_select_org_admin" on public.store_orders;
create policy "store_orders_select_org_admin"
  on public.store_orders for select
  to authenticated
  using (org_id is not null and public.is_org_admin(org_id));
