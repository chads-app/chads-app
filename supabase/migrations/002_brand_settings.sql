-- ============================================================================
-- Chads — Migration 002: Brand Customization & Self-Serve Settings
-- Additive, idempotent migration on public.organizations
-- ============================================================================

alter table public.organizations
  add column if not exists brand_color text not null default '#FF6B00',
  add column if not exists brand_logo_url text,
  add column if not exists whatsapp_default_number text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_organizations_brand_color_hex'
  ) then
    alter table public.organizations
      add constraint chk_organizations_brand_color_hex
      check (brand_color ~ '^#[0-9A-Fa-f]{6}$');
  end if;
end
$$;

comment on column public.organizations.brand_color is
  'Hex primary accent color (#RRGGBB) applied to id.chads.mx/claim/[tap_id] micro-landing.';

comment on column public.organizations.brand_logo_url is
  'Optional HTTPS logo URL displayed on the mobile NFC incentive claim screen.';
