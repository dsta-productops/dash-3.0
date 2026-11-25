-- Function to update chapter names across all related tables
CREATE OR REPLACE FUNCTION public.update_chapter_name_across_tables()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  -- Only proceed if the chapter name actually changed
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    -- Update chapter_name in surveys table
    UPDATE public.surveys 
    SET chapter_name = NEW.name 
    WHERE chapter_id = NEW.id;
    
    -- Update chapter_name in survey_responses table
    UPDATE public.survey_responses 
    SET chapter_name = NEW.name 
    WHERE chapter_name = OLD.name;
    
    -- Update chapter_name in survey_metrics table
    UPDATE public.survey_metrics 
    SET chapter_name = NEW.name 
    WHERE chapter_name = OLD.name;
    
    -- Update chapter_name in programmes table
    UPDATE public.programmes 
    SET chapter_name = NEW.name 
    WHERE chapter_name = OLD.name;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Create trigger to update chapter names when chapters table is updated
DROP TRIGGER IF EXISTS update_chapter_name_trigger ON public.chapters;
CREATE TRIGGER update_chapter_name_trigger
  AFTER UPDATE ON public.chapters
  FOR EACH ROW
  EXECUTE FUNCTION public.update_chapter_name_across_tables();

-- Update existing data to sync with current chapter names
UPDATE public.surveys 
SET chapter_name = chapters.name
FROM public.chapters 
WHERE surveys.chapter_id = chapters.id 
AND surveys.chapter_name != chapters.name;

UPDATE public.survey_responses 
SET chapter_name = chapters.name
FROM public.surveys, public.chapters
WHERE survey_responses.survey_id = surveys.id 
AND surveys.chapter_id = chapters.id 
AND survey_responses.chapter_name != chapters.name;

UPDATE public.survey_metrics 
SET chapter_name = chapters.name
FROM public.surveys, public.chapters
WHERE survey_metrics.survey_id = surveys.id 
AND surveys.chapter_id = chapters.id 
AND survey_metrics.chapter_name != chapters.name;

UPDATE public.programmes 
SET chapter_name = chapters.name
FROM public.portfolios, public.chapters
WHERE programmes.portfolio_id = portfolios.id 
AND portfolios.chapter_id = chapters.id 
AND programmes.chapter_name != chapters.name;