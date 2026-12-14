-- ============================================================================
-- Chads — Migration 004: Chad Free Profile Polish (Themes & View/vCard Metrics)
-- Additive, idempotent migration on public.digital_profiles
-- ============================================================================

alter table public.digital_profiles
  add column if not exists theme_style text not null default 'light',
  add column if not exists views_count integer not null default 0,
  add column if not exists vcard_downloads_count integer not null default 0;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'chk_digital_profiles_theme_style'
  ) then
    alter table public.digital_profiles
      add constraint chk_digital_profiles_theme_style
      check (theme_style in ('light', 'dark', 'brand'));
  end if;
end
$$;

-- Atomic counter increment helper for non-blocking profile view / vCard tracking
create or replace function public.increment_profile_counter(
  p_handle text,
  p_metric text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_metric = 'views' then
    update public.digital_profiles
      set views_count = views_count + 1
      where handle = p_handle;
  elsif p_metric = 'vcard' then
    update public.digital_profiles
      set vcard_downloads_count = vcard_downloads_count + 1
      where handle = p_handle;
  end if;
end;
$$;
