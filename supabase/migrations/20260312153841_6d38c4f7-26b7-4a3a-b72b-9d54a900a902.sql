
-- Add project_status column with default 'active'
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS project_status text NOT NULL DEFAULT 'active';

-- Migrate existing data: set archived projects to 'archived' status
UPDATE public.projects SET project_status = 'archived' WHERE is_archived = true;
UPDATE public.projects SET project_status = 'active' WHERE is_archived = false;
