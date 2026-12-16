-- ============================================================================
-- Chads — Migration 015: Agentic AI Usage Quotas & Public Profile Concierge
-- Additive, idempotent migration with strict RLS by org_id
-- ============================================================================

-- 1. Optional AI Concierge settings on digital_profiles
alter table public.digital_profiles
  add column if not exists ai_concierge_enabled boolean not null default false;

alter table public.digital_profiles
  add column if not exists ai_context text;

-- 2. Per-organization AI Usage Ledger (enforces monthly plan quotas & cost control)
create table if not exists public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  feature text not null
    check (
      feature in (
        'profile_autofill',
        'crm_capture',
        'crm_followup',
        'command_bar',
        'profile_concierge'
      )
    ),
  model text not null,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  estimated_cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_usage_events_org_created
  on public.ai_usage_events (org_id, created_at desc);

alter table public.ai_usage_events enable row level security;

drop policy if exists "ai_usage_events_select_org" on public.ai_usage_events;
create policy "ai_usage_events_select_org"
  on public.ai_usage_events for select
  using (org_id in (select public.user_org_ids()));
