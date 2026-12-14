-- ============================================================================
-- Chads MVP Optional Seed Data (run AFTER 001_phygital_schema.sql)
-- Idempotent seed with 1 demo organization, 2 stores, 3 NFC tags, and sample
-- taps / identities / conversions for end-to-end verification.
-- ============================================================================

insert into public.organizations (id, name, slug, webhook_secret, attribution_window_days, commission_rate)
values (
  '00000000-0000-4000-8000-000000000001',
  'Chads Demo Brand',
  'chads-demo',
  'chads_demo_webhook_secret_change_me',
  14,
  0.0500
)
on conflict (slug) do nothing;

insert into public.stores (id, org_id, name, city, address)
values
  (
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000001',
    'Flagship Roma Norte',
    'CDMX',
    'Álvaro Obregón 185, Roma Norte'
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000001',
    'Punto Valle San Pedro',
    'Monterrey',
    'Río Missouri 555, San Pedro Garza García'
  )
on conflict (id) do nothing;

insert into public.nfc_tags (
  id, tag_code, org_id, store_id, staff_name, flow_mode,
  destination_url, whatsapp_number, incentive_title, incentive_code, is_active
)
values
  (
    '20000000-0000-4000-8000-000000000001',
    'CHD-1001',
    '00000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Sofía Ramírez',
    'incentive_whatsapp',
    'https://tienda.ejemplo.mx/coleccion',
    '+525512345678',
    '10% OFF en tu próxima compra online',
    'ROMA10',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'CHD-1002',
    '00000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'Diego Morales',
    'incentive_form',
    'https://tienda.ejemplo.mx/nuevos',
    null,
    'Envío gratis + 10% OFF online',
    'CHADS10',
    true
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    'CHD-1003',
    '00000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000002',
    'Valeria Garza',
    'direct_redirect',
    'https://tienda.ejemplo.mx/bestsellers',
    null,
    null,
    null,
    true
  )
on conflict (tag_code) do nothing;
