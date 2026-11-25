-- RECONSTRUCTION SHIM: recalculate_survey_metrics() exists in prod but no migration creates it.
-- Body taken from the Lovable schema dump (supabase/lovable-schema-reference.sql).
CREATE OR REPLACE FUNCTION public.recalculate_survey_metrics()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  survey_record RECORD;
BEGIN
  FOR survey_record IN SELECT id FROM public.surveys LOOP
    PERFORM public.calculate_survey_metrics(survey_record.id);
  END LOOP;
END;
$function$;

-- Other functions that exist in prod but are created by no migration (bodies from the dump):
CREATE OR REPLACE FUNCTION public.sync_programme_chapter_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT c.name INTO NEW.chapter_name
  FROM public.portfolios p
  JOIN public.chapters c ON p.chapter_id = c.id
  WHERE p.id = NEW.portfolio_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_project_portfolio_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.portfolio_id IS NOT NULL THEN
    SELECT name INTO NEW.portfolio_name FROM public.portfolios WHERE id = NEW.portfolio_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_project_programme_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.programme_id IS NOT NULL THEN
    SELECT name INTO NEW.programme_name FROM public.programmes WHERE id = NEW.programme_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_response_project_chapter()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT project_name, chapter_name INTO NEW.project_name, NEW.chapter_name
  FROM public.surveys WHERE id = NEW.survey_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_project_programme_names()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.projects SET programme_name = NEW.name WHERE programme_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_survey_metrics_on_response_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.calculate_survey_metrics(OLD.survey_id);
    RETURN OLD;
  ELSE
    PERFORM public.calculate_survey_metrics(NEW.survey_id);
    RETURN NEW;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_survey_metrics_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_survey_remarks_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF (OLD.remarks IS DISTINCT FROM NEW.remarks) OR (OLD.team_remarks IS DISTINCT FROM NEW.team_remarks) THEN
    NEW.created_at = now();
  END IF;
  RETURN NEW;
END;
$function$;
