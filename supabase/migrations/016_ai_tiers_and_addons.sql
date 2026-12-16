-- ============================================================================
-- Chads — Migration 016: Split Included SaaS Config AI vs Paid Add-on Queries
-- Additive, idempotent migration
-- ============================================================================

-- 1. Organization AI Add-on & Extra Credits
alter table public.organizations
  add column if not exists ai_pro_addon_active boolean not null default false;

alter table public.organizations
  add column if not exists ai_extra_credits integer not null default 0;

-- 2. Classify every AI usage event as either `included_config` or `paid_addon`
alter table public.ai_usage_events
  add column if not exists billing_tier text not null default 'included_config';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_ai_usage_events_billing_tier'
  ) then
    alter table public.ai_usage_events
      add constraint chk_ai_usage_events_billing_tier
      check (billing_tier in ('included_config', 'paid_addon'));
  end if;
end
$$;

create index if not exists idx_ai_usage_events_org_tier_created
  on public.ai_usage_events (org_id, billing_tier, created_at desc);
