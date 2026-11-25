
-- Reset category default to 'general'
ALTER TABLE public.announcements ALTER COLUMN category SET DEFAULT 'general';

-- Migrate existing data
UPDATE public.announcements SET category = 'project' WHERE category = 'system_updates';
UPDATE public.announcements SET category = 'general' WHERE category = 'notifications';
