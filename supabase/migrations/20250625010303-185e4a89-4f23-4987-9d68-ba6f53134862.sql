
-- Create vendor_ux_team table to store vendor UX team size data
CREATE TABLE public.vendor_ux_team (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id text NOT NULL,
  project_name text,
  chapter_id text,
  chapter_name text,
  vendor_ux_team_size integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT unique_project_vendor_ux UNIQUE (project_id)
);

-- Create trigger to automatically update timestamps
CREATE TRIGGER update_vendor_ux_team_timestamp
  BEFORE UPDATE ON public.vendor_ux_team
  FOR EACH ROW
  EXECUTE FUNCTION public.update_timestamp();

-- Create function to sync vendor UX team data when project changes
CREATE OR REPLACE FUNCTION public.sync_vendor_ux_team_project_data()
RETURNS trigger
LANGUAGE plpgsql
AS $$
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
$$;

-- Create trigger to sync data when projects are updated
CREATE TRIGGER sync_vendor_ux_team_on_project_update
  AFTER UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_vendor_ux_team_project_data();

-- Create function to sync chapter names when chapters are updated
CREATE OR REPLACE FUNCTION public.sync_vendor_ux_team_chapter_data()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Update chapter_name in vendor_ux_team when chapter name changes
  UPDATE public.vendor_ux_team 
  SET chapter_name = NEW.name
  WHERE chapter_id = NEW.id;
  
  RETURN NEW;
END;
$$;

-- Create trigger to sync chapter names
CREATE TRIGGER sync_vendor_ux_team_on_chapter_update
  AFTER UPDATE ON public.chapters
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_vendor_ux_team_chapter_data();
