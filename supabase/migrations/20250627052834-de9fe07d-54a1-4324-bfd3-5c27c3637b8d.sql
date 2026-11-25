
-- Drop existing triggers and functions if they exist
DROP TRIGGER IF EXISTS sync_vendor_ux_team_on_project_update ON public.projects;
DROP TRIGGER IF EXISTS sync_vendor_ux_team_on_chapter_update ON public.chapters;
DROP FUNCTION IF EXISTS public.sync_vendor_ux_team_project_data();
DROP FUNCTION IF EXISTS public.sync_vendor_ux_team_chapter_data();

-- Create vendor_ux_team table to store vendor UX team size data
CREATE TABLE public.vendor_ux_team (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  project_name TEXT,
  chapter_id TEXT,
  chapter_name TEXT,
  vendor_ux_team_size INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_id)
);

-- Enable Row Level Security
ALTER TABLE public.vendor_ux_team ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated users
CREATE POLICY "Enable read access for authenticated users" 
ON public.vendor_ux_team 
FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Enable insert access for authenticated users" 
ON public.vendor_ux_team 
FOR INSERT 
TO authenticated 
WITH CHECK (true);

CREATE POLICY "Enable update access for authenticated users" 
ON public.vendor_ux_team 
FOR UPDATE 
TO authenticated 
USING (true) 
WITH CHECK (true);

CREATE POLICY "Enable delete access for authenticated users" 
ON public.vendor_ux_team 
FOR DELETE 
TO authenticated 
USING (true);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_vendor_ux_team_updated_at
  BEFORE UPDATE ON public.vendor_ux_team
  FOR EACH ROW
  EXECUTE FUNCTION public.update_timestamp();

-- Trigger to sync project name when project changes
CREATE OR REPLACE FUNCTION public.sync_vendor_ux_team_project_data()
RETURNS TRIGGER AS $$
BEGIN
  -- Update project_name and chapter info in vendor_ux_team when project changes
  UPDATE public.vendor_ux_team 
  SET 
    project_name = NEW.name,
    chapter_id = NEW.chapter_id
  WHERE project_id = NEW.id;
  
  -- Get chapter name
  UPDATE public.vendor_ux_team 
  SET chapter_name = (
    SELECT name FROM public.chapters WHERE id = NEW.chapter_id
  )
  WHERE project_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_vendor_ux_team_on_project_update
  AFTER UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_vendor_ux_team_project_data();

-- Trigger to sync chapter name when chapter changes
CREATE OR REPLACE FUNCTION public.sync_vendor_ux_team_chapter_data()
RETURNS TRIGGER AS $$
BEGIN
  -- Update chapter_name in vendor_ux_team when chapter name changes
  UPDATE public.vendor_ux_team 
  SET chapter_name = NEW.name
  WHERE chapter_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_vendor_ux_team_on_chapter_update
  AFTER UPDATE ON public.chapters
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_vendor_ux_team_chapter_data();
