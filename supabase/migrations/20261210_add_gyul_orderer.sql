-- Add nullable fields only. Existing order values stay untouched.
ALTER TABLE public.gyul_orders
  ADD COLUMN IF NOT EXISTS orderer_name text,
  ADD COLUMN IF NOT EXISTS orderer_phone text;
