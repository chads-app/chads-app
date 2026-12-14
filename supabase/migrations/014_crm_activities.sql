-- 014_crm_activities.sql
-- HubSpot-style CRM activity log for "Mi actividad" (notes, calls, whatsapp, emails, meetings, tasks)

create table if not exists public.crm_activities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  lead_id uuid references public.crm_leads(id) on delete cascade,
  activity_type text not null,
  title text not null,
  body text,
  due_at timestamptz,
  completed boolean not null default false,
  completed_at timestamptz,
  created_by_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_activities_type_check check (
    activity_type in ('note', 'call', 'whatsapp', 'email', 'meeting', 'task', 'nfc_tap')
  )
);

create index if not exists idx_crm_activities_org_created
  on public.crm_activities (org_id, created_at desc);

create index if not exists idx_crm_activities_lead_created
  on public.crm_activities (lead_id, created_at desc)
  where lead_id is not null;

alter table public.crm_activities enable row level security;

drop policy if exists crm_activities_select_org on public.crm_activities;
create policy crm_activities_select_org
  on public.crm_activities
  for select
  using (org_id in (select public.user_org_ids()));

drop policy if exists crm_activities_insert_org on public.crm_activities;
create policy crm_activities_insert_org
  on public.crm_activities
  for insert
  with check (org_id in (select public.user_org_ids()));

drop policy if exists crm_activities_update_org on public.crm_activities;
create policy crm_activities_update_org
  on public.crm_activities
  for update
  using (org_id in (select public.user_org_ids()));

drop policy if exists crm_activities_delete_org on public.crm_activities;
create policy crm_activities_delete_org
  on public.crm_activities
  for delete
  using (org_id in (select public.user_org_ids()));
