-- ============================================================================
-- Migration 017: Factory NFC Inventory & Claim-by-PIN Control (Nivel 1)
-- Ensures only Chads-issued physical NFC cards/keychains/stickers can be
-- activated and configured by customers via serial + 6-character PIN.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.nfc_factory_inventory (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_code            text NOT NULL UNIQUE,
  activation_pin      text NOT NULL,
  batch_label         text NOT NULL DEFAULT 'LOTE-01',
  device_type         text NOT NULL DEFAULT 'card'
                      CHECK (device_type IN ('card', 'keychain', 'sticker')),
  card_finish         text NOT NULL DEFAULT 'matte_black'
                      CHECK (card_finish IN ('matte_black', 'chads_orange', 'frost_white')),
  plan_tier           text NOT NULL DEFAULT 'solo'
                      CHECK (plan_tier IN ('solo', 'teams', 'omni')),
  status              text NOT NULL DEFAULT 'unclaimed'
                      CHECK (status IN ('unclaimed', 'claimed', 'revoked')),
  order_id            uuid REFERENCES public.store_orders(id) ON DELETE SET NULL,
  claimed_org_id      uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  claimed_by_user_id  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_tag_id      uuid REFERENCES public.nfc_tags(id) ON DELETE SET NULL,
  claimed_at          timestamptz,
  created_by_email    text,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nfc_factory_inventory_status
  ON public.nfc_factory_inventory (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_nfc_factory_inventory_batch
  ON public.nfc_factory_inventory (batch_label);

CREATE INDEX IF NOT EXISTS idx_nfc_factory_inventory_order
  ON public.nfc_factory_inventory (order_id)
  WHERE order_id IS NOT NULL;

ALTER TABLE public.nfc_factory_inventory ENABLE ROW LEVEL SECURITY;

-- Locked down to service_role only; customers activate via POST /api/nfc/claim
-- and internal @chads.mx staff manage batches via /api/admin/inventory.
DROP POLICY IF EXISTS "nfc_factory_inventory_no_public_access" ON public.nfc_factory_inventory;
CREATE POLICY "nfc_factory_inventory_no_public_access"
  ON public.nfc_factory_inventory
  FOR ALL
  USING (false)
  WITH CHECK (false);
