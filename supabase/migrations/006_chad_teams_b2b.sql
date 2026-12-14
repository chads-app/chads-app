-- ============================================================================
-- Chads — Migration 006: Chad Teams B2B Suite (Fleet, Sellers, GPS, OCR, RLS)
-- Additive, idempotent migration built on top of public.organizations (org_id)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1) Optional B2B metadata on public.organizations (ready for Ecart Pay & CFDI 4.0)
alter table public.organizations
  add column if not exists brand_mark text not null default 'C',
  add column if not exists ecart_pay_customer_id text,
  add column if not exists cfdi_rfc text;

-- 2) Team Sellers (Sales Reps / NFC Card Holders — pin_hash NEVER exposed to anon)
create table if not exists public.team_sellers (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references public.organizations(id) on delete cascade,
  user_id         uuid references auth.users(id) on delete set null,
  full_name       text not null check (char_length(trim(full_name)) between 2 and 100),
  initials        text not null check (char_length(trim(initials)) between 1 and 3),
  role_title      text not null check (char_length(trim(role_title)) between 2 and 100),
  city            text not null default 'Monterrey, NL' check (char_length(city) <= 100),
  phone_pretty    text not null check (char_length(phone_pretty) <= 24),
  phone_e164      text not null check (phone_e164 ~ '^\+?[0-9]{10,15}$'),
  whatsapp_number text not null check (whatsapp_number ~ '^[0-9]{10,15}$'),
  email           text check (email is null or char_length(email) <= 120),
  catalog_url     text check (catalog_url is null or catalog_url ~ '^(/|https?://)'),
  maps_url        text check (maps_url is null or maps_url ~ '^https?://'),
  note_title      text not null default 'Atención personalizada:' check (char_length(note_title) <= 60),
  note_text       text not null default '' check (char_length(note_text) <= 280),
  pin_hash        text,
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_team_sellers_org_id
  on public.team_sellers (org_id);
create index if not exists idx_team_sellers_org_active
  on public.team_sellers (org_id, active);

-- 3) Physical NFC Fleet Cards (chip stores permanent tag_code only; 1-click reassignment)
create table if not exists public.team_cards (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references public.organizations(id) on delete cascade,
  tag_code                text not null unique check (tag_code ~ '^[A-Za-z0-9_-]{2,24}$'),
  seller_id               uuid references public.team_sellers(id) on delete set null,
  status                  text not null default 'active'
    check (status in ('active', 'unassigned', 'suspended')),
  expo_mode_default       boolean not null default false,
  active_event_name       text check (active_event_name is null or char_length(active_event_name) <= 120),
  active_event_checkin_at timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index if not exists idx_team_cards_org_id
  on public.team_cards (org_id);
create index if not exists idx_team_cards_seller_id
  on public.team_cards (seller_id) where seller_id is not null;
create index if not exists idx_team_cards_org_status
  on public.team_cards (org_id, status);

-- 4) Seller Field GPS Check-ins (Trade Shows, Expos & Branches)
create table if not exists public.team_checkins (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  card_id     uuid not null references public.team_cards(id) on delete cascade,
  seller_id   uuid references public.team_sellers(id) on delete set null,
  event_name  text not null check (char_length(trim(event_name)) between 2 and 120),
  lat         numeric(8, 4) check (lat is null or (lat >= -90 and lat <= 90)),
  lng         numeric(9, 4) check (lng is null or (lng >= -180 and lng <= 180)),
  accuracy_m  integer check (accuracy_m is null or (accuracy_m >= 0 and accuracy_m <= 50000)),
  created_at  timestamptz not null default now()
);

create index if not exists idx_team_checkins_org_created
  on public.team_checkins (org_id, created_at desc);
create index if not exists idx_team_checkins_card_id
  on public.team_checkins (card_id);

-- 5) Security Audit Logs (PIN lockouts, failed attempts, OCR daily quota tracking)
create table if not exists public.security_audit_logs (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid references public.organizations(id) on delete cascade,
  card_id     uuid references public.team_cards(id) on delete set null,
  event_code  text not null check (char_length(event_code) <= 40),
  detail      text not null check (char_length(detail) <= 240),
  created_at  timestamptz not null default now()
);

create index if not exists idx_security_audit_logs_org_event_created
  on public.security_audit_logs (org_id, event_code, created_at desc);
create index if not exists idx_security_audit_logs_card_event_created
  on public.security_audit_logs (card_id, event_code, created_at desc);

-- 6) Extend crm_leads seamlessly for Chad Teams B2B capture (Expo, NFC & OCR Scanner)
alter table public.crm_leads
  add column if not exists team_card_id uuid references public.team_cards(id) on delete set null,
  add column if not exists seller_id uuid references public.team_sellers(id) on delete set null,
  add column if not exists active_event_name text not null default 'General',
  add column if not exists interest text,
  add column if not exists prospect_role text;

alter table public.crm_leads drop constraint if exists crm_leads_source_check;
alter table public.crm_leads drop constraint if exists chk_crm_leads_source;
alter table public.crm_leads
  add constraint chk_crm_leads_source
  check (source in ('nfc_card', 'digital_card', 'manual', 'team_nfc', 'team_expo', 'paper_scan'));

create index if not exists idx_crm_leads_org_event
  on public.crm_leads (org_id, active_event_name);
create index if not exists idx_crm_leads_seller_id
  on public.crm_leads (seller_id) where seller_id is not null;

-- 7) Integrity Triggers (same-org seller guard + org_id immutability + updated_at)
create or replace function public.prevent_org_id_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.org_id is distinct from old.org_id then
    raise exception 'No se permite cambiar org_id entre tenants';
  end if;
  return new;
end;
$$;

create or replace function public.enforce_team_card_seller_same_org()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_seller_org uuid;
begin
  if new.seller_id is not null then
    select s.org_id into v_seller_org
    from public.team_sellers s
    where s.id = new.seller_id;

    if v_seller_org is null or v_seller_org <> new.org_id then
      raise exception 'El vendedor asignado no pertenece a la misma organización de la tarjeta';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_team_sellers_updated_at on public.team_sellers;
create trigger trg_team_sellers_updated_at
  before update on public.team_sellers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_team_cards_updated_at on public.team_cards;
create trigger trg_team_cards_updated_at
  before update on public.team_cards
  for each row execute function public.set_updated_at();

drop trigger if exists trg_team_sellers_lock_org on public.team_sellers;
create trigger trg_team_sellers_lock_org
  before update on public.team_sellers
  for each row execute function public.prevent_org_id_change();

drop trigger if exists trg_team_cards_lock_org on public.team_cards;
create trigger trg_team_cards_lock_org
  before update on public.team_cards
  for each row execute function public.prevent_org_id_change();

drop trigger if exists trg_team_checkins_lock_org on public.team_checkins;
create trigger trg_team_checkins_lock_org
  before update on public.team_checkins
  for each row execute function public.prevent_org_id_change();

drop trigger if exists trg_team_cards_seller_same_org on public.team_cards;
create trigger trg_team_cards_seller_same_org
  before insert or update on public.team_cards
  for each row execute function public.enforce_team_card_seller_same_org();

-- 8) Controlled Public RPC for /c/[tag_code] (NEVER exposes pin_hash)
create or replace function public.get_public_team_card_profile(p_tag_code text)
returns table (
  card_id           uuid,
  org_id            uuid,
  tag_code          text,
  organization_name text,
  brand_mark        text,
  brand_color       text,
  seller_id         uuid,
  seller_name       text,
  initials          text,
  role_title        text,
  city              text,
  phone_pretty      text,
  phone_e164        text,
  whatsapp_number   text,
  email             text,
  catalog_url       text,
  maps_url          text,
  note_title        text,
  note_text         text,
  expo_mode_default boolean,
  active_event_name text,
  has_pin           boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id                      as card_id,
    c.org_id                  as org_id,
    c.tag_code                as tag_code,
    o.name                    as organization_name,
    coalesce(o.brand_mark, upper(left(o.name, 1))) as brand_mark,
    coalesce(o.brand_color, '#FF6B00')             as brand_color,
    s.id                      as seller_id,
    s.full_name               as seller_name,
    s.initials                as initials,
    s.role_title              as role_title,
    s.city                    as city,
    s.phone_pretty            as phone_pretty,
    s.phone_e164              as phone_e164,
    s.whatsapp_number         as whatsapp_number,
    s.email                   as email,
    s.catalog_url             as catalog_url,
    s.maps_url                as maps_url,
    s.note_title              as note_title,
    s.note_text               as note_text,
    c.expo_mode_default       as expo_mode_default,
    c.active_event_name       as active_event_name,
    (s.pin_hash is not null)  as has_pin
  from public.team_cards c
  join public.organizations o on o.id = c.org_id
  join public.team_sellers s  on s.id = c.seller_id
  where lower(c.tag_code) = lower(trim(p_tag_code))
    and c.status = 'active'
    and s.active = true
  limit 1;
$$;

revoke all on function public.get_public_team_card_profile(text) from public;
grant execute on function public.get_public_team_card_profile(text) to anon, authenticated;

-- 9) Strict Row Level Security on ALL new tables
alter table public.team_sellers        enable row level security;
alter table public.team_cards          enable row level security;
alter table public.team_checkins       enable row level security;
alter table public.security_audit_logs enable row level security;

-- team_sellers (authenticated members only; NEVER anon)
drop policy if exists "team_sellers_select_org" on public.team_sellers;
create policy "team_sellers_select_org"
  on public.team_sellers for select
  to authenticated
  using (org_id in (select public.user_org_ids()));

drop policy if exists "team_sellers_insert_org" on public.team_sellers;
create policy "team_sellers_insert_org"
  on public.team_sellers for insert
  to authenticated
  with check (public.is_org_admin(org_id));

drop policy if exists "team_sellers_update_org" on public.team_sellers;
create policy "team_sellers_update_org"
  on public.team_sellers for update
  to authenticated
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id));

drop policy if exists "team_sellers_delete_org" on public.team_sellers;
create policy "team_sellers_delete_org"
  on public.team_sellers for delete
  to authenticated
  using (public.is_org_admin(org_id));

-- team_cards (authenticated members read; admins manage/reassign)
drop policy if exists "team_cards_select_org" on public.team_cards;
create policy "team_cards_select_org"
  on public.team_cards for select
  to authenticated
  using (org_id in (select public.user_org_ids()));

drop policy if exists "team_cards_insert_org" on public.team_cards;
create policy "team_cards_insert_org"
  on public.team_cards for insert
  to authenticated
  with check (public.is_org_admin(org_id));

drop policy if exists "team_cards_update_org" on public.team_cards;
create policy "team_cards_update_org"
  on public.team_cards for update
  to authenticated
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id));

drop policy if exists "team_cards_delete_org" on public.team_cards;
create policy "team_cards_delete_org"
  on public.team_cards for delete
  to authenticated
  using (public.is_org_admin(org_id));

-- team_checkins (authenticated members read/insert; admins update/delete)
drop policy if exists "team_checkins_select_org" on public.team_checkins;
create policy "team_checkins_select_org"
  on public.team_checkins for select
  to authenticated
  using (org_id in (select public.user_org_ids()));

drop policy if exists "team_checkins_insert_org" on public.team_checkins;
create policy "team_checkins_insert_org"
  on public.team_checkins for insert
  to authenticated
  with check (
    org_id in (select public.user_org_ids())
    and exists (
      select 1 from public.team_cards c
      where c.id = card_id and c.org_id = team_checkins.org_id
    )
  );

drop policy if exists "team_checkins_delete_org" on public.team_checkins;
create policy "team_checkins_delete_org"
  on public.team_checkins for delete
  to authenticated
  using (public.is_org_admin(org_id));

-- security_audit_logs (admin read only; writes via service_role)
drop policy if exists "security_audit_logs_select_admin" on public.security_audit_logs;
create policy "security_audit_logs_select_admin"
  on public.security_audit_logs for select
  to authenticated
  using (org_id is not null and public.is_org_admin(org_id));
