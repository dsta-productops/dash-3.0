
-- Change visibility column from text to text array to store multiple roles
ALTER TABLE public.announcements ALTER COLUMN visibility DROP DEFAULT;
ALTER TABLE public.announcements ALTER COLUMN visibility TYPE text[] USING ARRAY[visibility];
ALTER TABLE public.announcements ALTER COLUMN visibility SET DEFAULT ARRAY['all']::text[];

-- Update existing rows: convert single-element arrays
UPDATE public.announcements SET visibility = ARRAY['all']::text[] WHERE visibility = ARRAY['all'] OR visibility IS NULL;
