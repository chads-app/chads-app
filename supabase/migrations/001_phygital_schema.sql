-- ============================================================================
-- Chads (app.chads.mx / id.chads.mx) — Phygital Omnichannel Attribution MVP
-- Migration: 001_phygital_schema.sql
-- Target: Supabase PostgreSQL 15+ with Row Level Security (RLS) by org_id
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Core Multi-Tenant Tables
-- ----------------------------------------------------------------------------

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  webhook_secret text not null default encode(gen_random_bytes(24), 'hex'),
  attribution_window_days integer not null default 14
    check (attribution_window_days between 1 and 90),
  commission_rate numeric(5, 4) not null default 0.0500
    check (commission_rate >= 0 and commission_rate <= 1),
  created_at timestamptz not null default now()
);

comment on table public.organizations is
  'B2B merchant tenants (D2C brands / retailers) on app.chads.mx.';

-- Membership table bridging Supabase auth.users -> organizations for RLS
create table if not exists public.organization_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member'
    check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create index if not exists idx_org_members_user_id
  on public.organization_members (user_id);

-- Physical retail locations / branches
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  city text,
  address text,
  created_at timestamptz not null default now(),
  unique (id, org_id)
);

create index if not exists idx_stores_org_id
  on public.stores (org_id);

-- Physical NFC tags deployed at checkout counters, displays, or staff badges
create table if not exists public.nfc_tags (
  id uuid primary key default gen_random_uuid(),
  tag_code text not null unique,
  org_id uuid not null references public.organizations(id) on delete cascade,
  store_id uuid not null,
  staff_name text,
  flow_mode text not null default 'direct_redirect'
    check (flow_mode in ('direct_redirect', 'incentive_whatsapp', 'incentive_form')),
  destination_url text not null,
  whatsapp_number text,
  incentive_title text,
  incentive_code text,
  -- Optional per-tag HMAC secret & monotonic counter for dynamic NFC anti-cloning (?ctr=&sig=)
  signing_secret text,
  last_counter bigint not null default 0 check (last_counter >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint fk_nfc_tags_store_org
    foreign key (store_id, org_id)
    references public.stores (id, org_id)
    on delete cascade,
  unique (id, org_id)
);

create index if not exists idx_nfc_tags_org_store
  on public.nfc_tags (org_id, store_id);

create index if not exists idx_nfc_tags_active_code
  on public.nfc_tags (tag_code)
  where is_active = true;

-- Individual physical NFC tap events captured on id.chads.mx/t/[tag_code]
create table if not exists public.tap_events (
  id uuid primary key default gen_random_uuid(),
  tag_id uuid not null,
  org_id uuid not null references public.organizations(id) on delete cascade,
  store_id uuid not null,
  chads_pid uuid not null,
  -- Short deterministic code (e.g. CHADS-A7F9) used by the WhatsApp Bridge to map phone -> chads_pid
  claim_code text unique,
  is_verified_tap boolean not null default false,
  chip_counter bigint,
  device_os text not null default 'unknown',
  user_agent_hash text not null,
  created_at timestamptz not null default now(),
  constraint fk_tap_events_tag_org
    foreign key (tag_id, org_id)
    references public.nfc_tags (id, org_id)
    on delete cascade,
  constraint fk_tap_events_store_org
    foreign key (store_id, org_id)
    references public.stores (id, org_id)
    on delete cascade,
  unique (id, org_id)
);

create index if not exists idx_tap_events_org_pid_created
  on public.tap_events (org_id, chads_pid, created_at desc);

create index if not exists idx_tap_events_org_store_created
  on public.tap_events (org_id, store_id, created_at desc);

create index if not exists idx_tap_events_tag_created
  on public.tap_events (tag_id, created_at desc);

-- Hybrid Identity Resolution Graph (survives Safari/iOS ITP cookie expiration)
create table if not exists public.identity_graph (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  chads_pid uuid not null,
  email text,
  phone text,
  source text not null
    check (source in ('whatsapp_bridge', 'web_form', 'checkout_pixel')),
  updated_at timestamptz not null default now(),
  constraint uq_identity_graph_org_pid unique (org_id, chads_pid),
  constraint chk_identity_graph_has_identifier
    check (email is not null or phone is not null)
);

create index if not exists idx_identity_graph_org_email
  on public.identity_graph (org_id, lower(email))
  where email is not null;

create index if not exists idx_identity_graph_org_phone
  on public.identity_graph (org_id, phone)
  where phone is not null;

-- Online orders (Tiendanube / Shopify) attributed back to physical store & staff
create table if not exists public.attributed_conversions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  store_id uuid not null,
  tag_id uuid not null,
  tap_event_id uuid not null,
  external_order_id text not null,
  platform text not null check (platform in ('tiendanube', 'shopify')),
  order_total numeric(12, 2) not null check (order_total >= 0),
  currency text not null default 'MXN',
  staff_commission numeric(12, 2) not null default 0 check (staff_commission >= 0),
  customer_identifier text not null,
  time_to_convert_hours numeric(10, 2) not null check (time_to_convert_hours >= 0),
  created_at timestamptz not null default now(),
  constraint fk_conversions_store_org
    foreign key (store_id, org_id)
    references public.stores (id, org_id)
    on delete cascade,
  constraint fk_conversions_tag_org
    foreign key (tag_id, org_id)
    references public.nfc_tags (id, org_id)
    on delete cascade,
  constraint fk_conversions_tap_org
    foreign key (tap_event_id, org_id)
    references public.tap_events (id, org_id)
    on delete cascade,
  -- Idempotency key: prevents double attribution on webhook retries
  constraint uq_conversions_org_platform_order
    unique (org_id, platform, external_order_id)
);

create index if not exists idx_conversions_org_created
  on public.attributed_conversions (org_id, created_at desc);

create index if not exists idx_conversions_org_store_tag
  on public.attributed_conversions (org_id, store_id, tag_id);

-- ----------------------------------------------------------------------------
-- 2. Triggers & Utility Functions
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_identity_graph_updated_at on public.identity_graph;
create trigger trg_identity_graph_updated_at
  before update on public.identity_graph
  for each row
  execute function public.set_updated_at();

-- Helper: returns all org_ids the current authenticated user belongs to.
-- Supports both organization_members rows and optional custom JWT org_id claim.
create or replace function public.user_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select om.org_id
  from public.organization_members om
  where om.user_id = auth.uid()
  union
  select nullif(auth.jwt() ->> 'org_id', '')::uuid
  where nullif(auth.jwt() ->> 'org_id', '') is not null;
$$;

create or replace function public.is_org_admin(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members om
    where om.org_id = target_org_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. Row Level Security (RLS) Policies — Strict Tenant Isolation by org_id
--    Note: Server-side capture/webhook routes use Supabase service_role,
--    which bypasses RLS safely after explicit signature/token validation.
-- ----------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.stores enable row level security;
alter table public.nfc_tags enable row level security;
alter table public.tap_events enable row level security;
alter table public.identity_graph enable row level security;
alter table public.attributed_conversions enable row level security;

-- organizations
create policy "orgs_select_member"
  on public.organizations for select
  using (id in (select public.user_org_ids()));

create policy "orgs_update_admin"
  on public.organizations for update
  using (public.is_org_admin(id))
  with check (public.is_org_admin(id));

-- organization_members
create policy "org_members_select_same_org"
  on public.organization_members for select
  using (org_id in (select public.user_org_ids()));

create policy "org_members_manage_admin"
  on public.organization_members for all
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id));

-- stores
create policy "stores_select_org"
  on public.stores for select
  using (org_id in (select public.user_org_ids()));

create policy "stores_insert_org"
  on public.stores for insert
  with check (org_id in (select public.user_org_ids()));

create policy "stores_update_org"
  on public.stores for update
  using (org_id in (select public.user_org_ids()))
  with check (org_id in (select public.user_org_ids()));

create policy "stores_delete_admin"
  on public.stores for delete
  using (public.is_org_admin(org_id));

-- nfc_tags
create policy "nfc_tags_select_org"
  on public.nfc_tags for select
  using (org_id in (select public.user_org_ids()));

create policy "nfc_tags_insert_org"
  on public.nfc_tags for insert
  with check (org_id in (select public.user_org_ids()));

create policy "nfc_tags_update_org"
  on public.nfc_tags for update
  using (org_id in (select public.user_org_ids()))
  with check (org_id in (select public.user_org_ids()));

create policy "nfc_tags_delete_admin"
  on public.nfc_tags for delete
  using (public.is_org_admin(org_id));

-- tap_events (append-only from capture service; read-only for dashboard users)
create policy "tap_events_select_org"
  on public.tap_events for select
  using (org_id in (select public.user_org_ids()));

-- identity_graph (read-only for dashboard users; mutated by capture/webhook APIs)
create policy "identity_graph_select_org"
  on public.identity_graph for select
  using (org_id in (select public.user_org_ids()));

-- attributed_conversions (read-only for dashboard users; mutated by order webhooks)
create policy "conversions_select_org"
  on public.attributed_conversions for select
  using (org_id in (select public.user_org_ids()));
