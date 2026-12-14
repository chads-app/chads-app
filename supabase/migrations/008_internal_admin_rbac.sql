-- ============================================================================
-- Chads — Migration 008: Internal Back Office RBAC (@chads.mx + Invite-Only)
-- Additive, idempotent migration on public.internal_admins & internal_admin_invites
-- ============================================================================

create extension if not exists pgcrypto;

-- 1) Authorized Internal Chads Team Members (strictly @chads.mx)
create table if not exists public.internal_admins (
  id               uuid primary key default gen_random_uuid(),
  email            text not null unique
    check (lower(email) ~ '^[^@\s]+@chads\.mx$'),
  user_id          uuid references auth.users(id) on delete set null,
  full_name        text,
  role             text not null default 'operator'
    check (role in ('super_admin', 'operator')),
  active           boolean not null default true,
  invited_by_email text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_internal_admins_email
  on public.internal_admins (lower(email));

drop trigger if exists trg_internal_admins_updated_at on public.internal_admins;
create trigger trg_internal_admins_updated_at
  before update on public.internal_admins
  for each row execute function public.set_updated_at();

-- 2) Single-Use 72h Admin Invitations (SHA-256 hashed tokens, strictly @chads.mx)
create table if not exists public.internal_admin_invites (
  id               uuid primary key default gen_random_uuid(),
  email            text not null
    check (lower(email) ~ '^[^@\s]+@chads\.mx$'),
  role             text not null default 'operator'
    check (role in ('super_admin', 'operator')),
  token_hash       text not null unique,
  invited_by_email text not null,
  expires_at       timestamptz not null,
  accepted_at      timestamptz,
  revoked_at       timestamptz,
  created_at       timestamptz not null default now()
);

create index if not exists idx_internal_admin_invites_email
  on public.internal_admin_invites (lower(email));

-- 3) Strict RLS: ZERO direct access for anon or regular authenticated clients
--    All reads/writes pass strictly through verified server-side Route Handlers.
alter table public.internal_admins        enable row level security;
alter table public.internal_admin_invites enable row level security;

-- 4) Bootstrap initial super_admin so internal team can immediately issue invites
insert into public.internal_admins (email, full_name, role, active, invited_by_email)
values ('demo@chads.mx', 'Admin Inicial Chads', 'super_admin', true, 'system')
on conflict (email) do update set
  role = 'super_admin',
  active = true;
