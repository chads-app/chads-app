-- ============================================================================
-- Chads — Migration 003: 4-Tier SaaS Plans, Digital Profiles & Mini CRM
-- Plans: free (Chad Free) | solo (Chad Solo) | teams (Chad Teams) | omni (Omni Chad)
-- Additive, idempotent migration with strict RLS by org_id
-- ============================================================================

-- 1. Add plan_tier to organizations
alter table public.organizations
  add column if not exists plan_tier text not null default 'free';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_organizations_plan_tier'
  ) then
    alter table public.organizations
      add constraint chk_organizations_plan_tier
      check (plan_tier in ('free', 'solo', 'teams', 'omni'));
  end if;
end
$$;

-- Keep pre-existing organizations on 'omni' so current Omni Chad workspaces stay uninterrupted
update public.organizations
set plan_tier = 'omni'
where plan_tier = 'free'
  and created_at < now() - interval '1 minute';

-- 2. Digital Profiles (Chad Free, Chad Solo, and individual reps in Chad Teams)
create table if not exists public.digital_profiles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  handle text not null unique
    check (handle ~ '^[a-z0-9][a-z0-9-]{1,48}$'),
  display_name text not null,
  job_title text,
  company_name text,
  bio text,
  avatar_url text,
  phone text,
  whatsapp text,
  email text,
  website_url text,
  accent_color text not null default '#FF6B00'
    check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  social_links jsonb not null default '[]'::jsonb,
  nfc_tag_id uuid references public.nfc_tags(id) on delete set null,
  lead_capture_enabled boolean not null default true,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_digital_profiles_org_id
  on public.digital_profiles (org_id);

create index if not exists idx_digital_profiles_user_id
  on public.digital_profiles (user_id);

drop trigger if exists trg_digital_profiles_updated_at on public.digital_profiles;
create trigger trg_digital_profiles_updated_at
  before update on public.digital_profiles
  for each row
  execute function public.set_updated_at();

-- 3. Mini CRM Leads (Chad Solo & Chad Teams)
create table if not exists public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid references public.digital_profiles(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  company text,
  notes text,
  stage text not null default 'new'
    check (stage in ('new', 'contacted', 'followup', 'won', 'lost')),
  source text not null default 'digital_card'
    check (source in ('nfc_card', 'digital_card', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_crm_leads_org_created
  on public.crm_leads (org_id, created_at desc);

create index if not exists idx_crm_leads_org_stage
  on public.crm_leads (org_id, stage);

drop trigger if exists trg_crm_leads_updated_at on public.crm_leads;
create trigger trg_crm_leads_updated_at
  before update on public.crm_leads
  for each row
  execute function public.set_updated_at();

-- 4. Row Level Security (RLS) by org_id
alter table public.digital_profiles enable row level security;
alter table public.crm_leads enable row level security;

drop policy if exists "digital_profiles_select_org" on public.digital_profiles;
create policy "digital_profiles_select_org"
  on public.digital_profiles for select
  using (org_id in (select public.user_org_ids()));

drop policy if exists "digital_profiles_insert_org" on public.digital_profiles;
create policy "digital_profiles_insert_org"
  on public.digital_profiles for insert
  with check (org_id in (select public.user_org_ids()));

drop policy if exists "digital_profiles_update_org" on public.digital_profiles;
create policy "digital_profiles_update_org"
  on public.digital_profiles for update
  using (org_id in (select public.user_org_ids()))
  with check (org_id in (select public.user_org_ids()));

drop policy if exists "digital_profiles_delete_org" on public.digital_profiles;
create policy "digital_profiles_delete_org"
  on public.digital_profiles for delete
  using (org_id in (select public.user_org_ids()));

drop policy if exists "crm_leads_select_org" on public.crm_leads;
create policy "crm_leads_select_org"
  on public.crm_leads for select
  using (org_id in (select public.user_org_ids()));

drop policy if exists "crm_leads_insert_org" on public.crm_leads;
create policy "crm_leads_insert_org"
  on public.crm_leads for insert
  with check (org_id in (select public.user_org_ids()));

drop policy if exists "crm_leads_update_org" on public.crm_leads;
create policy "crm_leads_update_org"
  on public.crm_leads for update
  using (org_id in (select public.user_org_ids()))
  with check (org_id in (select public.user_org_ids()));

drop policy if exists "crm_leads_delete_org" on public.crm_leads;
create policy "crm_leads_delete_org"
  on public.crm_leads for delete
  using (org_id in (select public.user_org_ids()));
