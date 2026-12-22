-- ============================================================================
-- Migration 018: Digital Profile Design Options
-- Adds configurable second gradient color (`banner_secondary_color`) and
-- button shape (`button_shape`: 'pill' | 'rounded' | 'square').
-- ============================================================================

ALTER TABLE public.digital_profiles
  ADD COLUMN IF NOT EXISTS banner_secondary_color text NOT NULL DEFAULT '#111111',
  ADD COLUMN IF NOT EXISTS button_shape text NOT NULL DEFAULT 'rounded'
    CHECK (button_shape IN ('pill', 'rounded', 'square'));
