-- 013_profile_booking_calendly.sql
-- Editable website label + Native Calendly-style booking & Google/Outlook calendar integration

alter table public.digital_profiles
  add column if not exists website_label text default 'Sitio web',
  add column if not exists booking_enabled boolean not null default false,
  add column if not exists booking_config jsonb not null default '{}'::jsonb;

create table if not exists public.profile_bookings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  profile_id uuid not null references public.digital_profiles(id) on delete cascade,
  guest_name text not null,
  guest_email text not null,
  guest_phone text,
  guest_company text,
  notes text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  duration_min integer not null default 30,
  timezone text not null default 'America/Mexico_City',
  meeting_title text not null,
  location_type text not null default 'google_meet',
  meeting_url text,
  calendar_provider text not null default 'chads',
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  constraint profile_bookings_status_check check (status in ('confirmed', 'completed', 'cancelled'))
);

create index if not exists idx_profile_bookings_profile_start
  on public.profile_bookings (profile_id, start_at desc);

create index if not exists idx_profile_bookings_org
  on public.profile_bookings (org_id, start_at desc);

alter table public.profile_bookings enable row level security;

drop policy if exists profile_bookings_select_org on public.profile_bookings;
create policy profile_bookings_select_org
  on public.profile_bookings
  for select
  using (org_id in (select public.user_org_ids()));

drop policy if exists profile_bookings_update_org on public.profile_bookings;
create policy profile_bookings_update_org
  on public.profile_bookings
  for update
  using (org_id in (select public.user_org_ids()));
