-- About Us display options: photo orientation (horizontal/vertical) and themed wave background toggle.
-- Additive and idempotent: safe to run on any existing database.
ALTER TABLE IF EXISTS public.store_settings
  ADD COLUMN IF NOT EXISTS about_us_photo_orientation varchar(20) DEFAULT 'horizontal',
  ADD COLUMN IF NOT EXISTS about_us_wave_bg boolean DEFAULT true;
