
-- First, create the 'enterpriseexperience' chapter if it doesn't exist
INSERT INTO public.chapters (id, name) 
VALUES ('enterpriseexperience', 'enterpriseexperience')
ON CONFLICT (id) DO NOTHING;

-- Then update all 'devexperience' references to 'enterpriseexperience' across all tables
-- Update chapters table
UPDATE public.chapters 
SET name = REPLACE(name, 'devexperience', 'enterpriseexperience')
WHERE name LIKE '%devexperience%';

-- Update projects table
UPDATE public.projects 
SET name = REPLACE(name, 'devexperience', 'enterpriseexperience')
WHERE name LIKE '%devexperience%';

UPDATE public.projects 
SET chapter_id = REPLACE(chapter_id, 'devexperience', 'enterpriseexperience')
WHERE chapter_id LIKE '%devexperience%';

-- Update surveys table
UPDATE public.surveys 
SET chapter_name = REPLACE(chapter_name, 'devexperience', 'enterpriseexperience')
WHERE chapter_name LIKE '%devexperience%';

UPDATE public.surveys 
SET project_name = REPLACE(project_name, 'devexperience', 'enterpriseexperience')
WHERE project_name LIKE '%devexperience%';

UPDATE public.surveys 
SET chapter_id = REPLACE(chapter_id, 'devexperience', 'enterpriseexperience')
WHERE chapter_id LIKE '%devexperience%';

UPDATE public.surveys 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

-- Update survey_responses table
UPDATE public.survey_responses 
SET chapter_name = REPLACE(chapter_name, 'devexperience', 'enterpriseexperience')
WHERE chapter_name LIKE '%devexperience%';

UPDATE public.survey_responses 
SET project_name = REPLACE(project_name, 'devexperience', 'enterpriseexperience')
WHERE project_name LIKE '%devexperience%';

-- Update survey_metrics table
UPDATE public.survey_metrics 
SET chapter_name = REPLACE(chapter_name, 'devexperience', 'enterpriseexperience')
WHERE chapter_name LIKE '%devexperience%';

UPDATE public.survey_metrics 
SET project_name = REPLACE(project_name, 'devexperience', 'enterpriseexperience')
WHERE project_name LIKE '%devexperience%';

-- Update custom_metrics tables
UPDATE public.custom_metrics 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

UPDATE public.custom_metrics_usability 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

UPDATE public.custom_metrics_desirability 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

UPDATE public.custom_metrics_utility 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

-- Update objectives table
UPDATE public.objectives 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

-- Update scorecards table
UPDATE public.scorecards 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

-- Update project_team_members table
UPDATE public.project_team_members 
SET project_id = REPLACE(project_id, 'devexperience', 'enterpriseexperience')
WHERE project_id LIKE '%devexperience%';

-- Update nominal_roll table
UPDATE public.nominal_roll 
SET chapter = REPLACE(chapter, 'devexperience', 'enterpriseexperience')
WHERE chapter LIKE '%devexperience%';

UPDATE public.nominal_roll 
SET name = REPLACE(name, 'devexperience', 'enterpriseexperience')
WHERE name LIKE '%devexperience%';

UPDATE public.nominal_roll 
SET role = REPLACE(role, 'devexperience', 'enterpriseexperience')
WHERE role LIKE '%devexperience%';

UPDATE public.nominal_roll 
SET appointment = REPLACE(appointment, 'devexperience', 'enterpriseexperience')
WHERE appointment LIKE '%devexperience%';

-- Now add columns to project_team_members table to include project and team member names
ALTER TABLE public.project_team_members 
ADD COLUMN IF NOT EXISTS project_name TEXT,
ADD COLUMN IF NOT EXISTS team_member_name TEXT;

-- Update the new columns with existing data
UPDATE public.project_team_members ptm
SET project_name = p.name
FROM public.projects p
WHERE ptm.project_id = p.id;

UPDATE public.project_team_members ptm
SET team_member_name = nr.name
FROM public.nominal_roll nr
WHERE ptm.team_member_id = nr.id;

-- Create a trigger function to automatically update the names when records are inserted or updated
CREATE OR REPLACE FUNCTION public.sync_project_team_member_names()
RETURNS TRIGGER AS $$
BEGIN
  -- Get project name
  SELECT name INTO NEW.project_name 
  FROM public.projects 
  WHERE id = NEW.project_id;
  
  -- Get team member name
  SELECT name INTO NEW.team_member_name 
  FROM public.nominal_roll 
  WHERE id = NEW.team_member_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists and create new one
DROP TRIGGER IF EXISTS sync_project_team_member_names_trigger ON public.project_team_members;
CREATE TRIGGER sync_project_team_member_names_trigger
  BEFORE INSERT OR UPDATE ON public.project_team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_project_team_member_names();

-- Create trigger to update project_team_members when project name changes
CREATE OR REPLACE FUNCTION public.update_project_team_members_project_name()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if the project name actually changed
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.project_team_members 
    SET project_name = NEW.name 
    WHERE project_id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_project_team_members_project_name_trigger ON public.projects;
CREATE TRIGGER update_project_team_members_project_name_trigger
  AFTER UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_project_team_members_project_name();

-- Create trigger to update project_team_members when team member name changes
CREATE OR REPLACE FUNCTION public.update_project_team_members_member_name()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if the team member name actually changed
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.project_team_members 
    SET team_member_name = NEW.name 
    WHERE team_member_id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_project_team_members_member_name_trigger ON public.nominal_roll;
CREATE TRIGGER update_project_team_members_member_name_trigger
  AFTER UPDATE ON public.nominal_roll
  FOR EACH ROW
  EXECUTE FUNCTION public.update_project_team_members_member_name();

-- Finally, remove the old 'devexperience' chapter if it exists
DELETE FROM public.chapters WHERE id = 'devexperience';
