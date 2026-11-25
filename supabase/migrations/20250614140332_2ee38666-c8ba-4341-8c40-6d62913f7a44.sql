-- Create a function to update project names across all related tables
CREATE OR REPLACE FUNCTION public.update_project_name_across_tables()
RETURNS TRIGGER AS $$
BEGIN
  -- Only proceed if the project name actually changed
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    -- Update project_name in surveys table
    UPDATE public.surveys 
    SET project_name = NEW.name 
    WHERE project_id = NEW.id;
    
    -- Update project_name in survey_responses table
    UPDATE public.survey_responses 
    SET project_name = NEW.name 
    WHERE project_name = OLD.name;
    
    -- Update project_name in survey_metrics table
    UPDATE public.survey_metrics 
    SET project_name = NEW.name 
    WHERE project_name = OLD.name;
    
    -- Update project_name in objectives table (if it exists)
    UPDATE public.objectives 
    SET title = REPLACE(title, OLD.name, NEW.name)
    WHERE project_id = NEW.id;
    
    -- Update project_name in scorecards table (if it exists) 
    UPDATE public.scorecards 
    SET title = REPLACE(title, OLD.name, NEW.name)
    WHERE project_id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
CREATE TRIGGER trigger_update_project_name_cascade
  AFTER UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.update_project_name_across_tables();