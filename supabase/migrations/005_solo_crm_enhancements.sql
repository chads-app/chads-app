-- ============================================================================
-- Chads — Migration 005: Chad Solo Enhancements (Device Style + Mini CRM Power)
-- Additive, idempotent migration on public.nfc_tags and public.crm_leads
-- ============================================================================

-- 1) Physical NFC device shape & finish for Chad Solo Tapni-style preview
alter table public.nfc_tags
  add column if not exists device_type text not null default 'card',
  add column if not exists card_finish text not null default 'matte_black';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_nfc_tags_device_type'
  ) then
    alter table public.nfc_tags
      add constraint chk_nfc_tags_device_type
      check (device_type in ('card', 'keychain', 'sticker'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_nfc_tags_card_finish'
  ) then
    alter table public.nfc_tags
      add constraint chk_nfc_tags_card_finish
      check (card_finish in ('matte_black', 'chads_orange', 'frost_white'));
  end if;
end
$$;

-- 2) Follow-up reminders, tags & deal value on Mini CRM leads
alter table public.crm_leads
  add column if not exists next_followup_at timestamptz,
  add column if not exists tags text[] not null default '{}',
  add column if not exists deal_value numeric(12, 2);

create index if not exists idx_crm_leads_org_followup
  on public.crm_leads (org_id, next_followup_at)
  where next_followup_at is not null;
