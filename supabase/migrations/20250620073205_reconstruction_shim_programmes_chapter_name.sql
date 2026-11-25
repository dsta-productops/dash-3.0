-- RECONSTRUCTION SHIM: programmes.chapter_name exists in prod and is used by 20250711011817,
-- but no migration adds it (it was added by hand). Add it right after programmes is recreated.
ALTER TABLE public.programmes ADD COLUMN IF NOT EXISTS chapter_name text;
