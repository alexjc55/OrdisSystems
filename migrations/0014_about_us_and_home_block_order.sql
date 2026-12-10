-- Additive migration: About Us section content & visual homepage block order
-- Existing stores keep home_block_order = NULL and show_about_us = false,
-- preserving their previous homepage layout until explicitly updated.

ALTER TABLE IF EXISTS public.store_settings
  ADD COLUMN IF NOT EXISTS about_title varchar(255),
  ADD COLUMN IF NOT EXISTS about_title_en varchar(255),
  ADD COLUMN IF NOT EXISTS about_title_he varchar(255),
  ADD COLUMN IF NOT EXISTS about_title_ar varchar(255),
  ADD COLUMN IF NOT EXISTS show_about_us boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS home_block_order jsonb;

ALTER TABLE IF EXISTS public.themes
  ADD COLUMN IF NOT EXISTS show_about_us boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS home_block_order jsonb;
