-- ============================================================================
-- Chads — Migration 009: Profile Banner Styles (Solid, Gradient, Custom Image)
-- Additive, idempotent migration on public.digital_profiles
-- ============================================================================

alter table public.digital_profiles
  add column if not exists banner_style text not null default 'gradient',
  add column if not exists banner_image_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_digital_profiles_banner_style'
  ) then
    alter table public.digital_profiles
      add constraint chk_digital_profiles_banner_style
      check (banner_style in ('solid', 'gradient', 'image'));
  end if;
end
$$;
