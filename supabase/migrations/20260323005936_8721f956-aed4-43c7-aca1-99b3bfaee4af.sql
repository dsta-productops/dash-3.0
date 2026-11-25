
-- Add visibility and metadata columns to announcements
ALTER TABLE public.announcements 
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;

-- Update existing system_updates notifications to admin_only visibility
UPDATE public.announcements 
SET visibility = 'admin_only' 
WHERE category = 'system_updates' 
  AND (title LIKE 'New project added:%' OR title LIKE 'New programme%' OR title LIKE 'New portfolio%');

-- Update notify_project_change function with better wording and visibility
CREATE OR REPLACE FUNCTION public.notify_project_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_content TEXT;
  notif_visibility TEXT;
  notif_metadata JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    notif_title := 'New project created: ' || NEW.name;
    notif_content := 'A new project "' || NEW.name || '" has been created.';
    notif_visibility := 'admin_only';
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'created');
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.name IS NOT DISTINCT FROM NEW.name AND OLD.project_status IS NOT DISTINCT FROM NEW.project_status THEN
      RETURN NEW;
    END IF;
    notif_title := 'Project "' || NEW.name || '" has been updated';
    notif_content := 'Project "' || NEW.name || '" has been updated.';
    notif_visibility := 'all';
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'updated');
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'system_updates'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'system_updates', true, now(), notif_visibility, notif_metadata);
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Update notify_survey_started with metadata
CREATE OR REPLACE FUNCTION public.notify_survey_started()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_metadata JSONB;
BEGIN
  notif_title := 'Survey started for "' || NEW.project_name || '" (' || NEW.testing_type || ' test)';
  notif_metadata := jsonb_build_object('project_id', NEW.project_id, 'survey_id', NEW.id, 'action', 'survey_started');
  
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'system_updates'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (
      notif_title,
      'A ' || NEW.testing_type || ' test survey for "' || NEW.project_name || '" has started and is open until ' || to_char(NEW.end_date, 'DD Mon YYYY') || '.',
      'system_updates',
      true,
      now(),
      'all',
      notif_metadata
    );
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Update notify_new_test_result with metadata
CREATE OR REPLACE FUNCTION public.notify_new_test_result()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_metadata JSONB;
  v_project_id TEXT;
BEGIN
  notif_title := 'New test response submitted for "' || COALESCE(NEW.project_name, 'Unknown Project') || '"';
  
  -- Try to get project_id from the survey
  SELECT project_id INTO v_project_id FROM public.surveys WHERE id = NEW.survey_id;
  notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'survey_id', NEW.survey_id, 'action', 'test_response');
  
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'system_updates'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (
      notif_title,
      'A new test response has been submitted for "' || COALESCE(NEW.project_name, 'Unknown Project') || '".',
      'system_updates',
      true,
      now(),
      'all',
      notif_metadata
    );
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Update check_metrics_threshold with metadata
CREATE OR REPLACE FUNCTION public.check_metrics_threshold()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  proj_name TEXT;
  v_project_id TEXT;
  notif_metadata JSONB;
BEGIN
  IF NEW.response_count IS NULL OR NEW.response_count = 0 THEN
    RETURN NEW;
  END IF;
  
  proj_name := COALESCE(NEW.project_name, 'Unknown Project');
  
  -- Get project_id from survey
  SELECT s.project_id INTO v_project_id FROM public.surveys s WHERE s.id = NEW.survey_id;
  
  -- Check SUS < 68
  IF NEW."SUS" IS NOT NULL AND NEW."SUS" < 68 THEN
    notif_title := 'Low SUS score (' || ROUND(NEW."SUS", 1) || ') for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_sus');
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The SUS score for "' || proj_name || '" is ' || ROUND(NEW."SUS", 1) || ', which is below the threshold of 68.', 'system_updates', true, now(), 'all', notif_metadata);
    END IF;
  END IF;
  
  -- Check Projected SUS < 68
  IF NEW."Projected SUS" IS NOT NULL AND NEW."Projected SUS" < 68 THEN
    notif_title := 'Low Projected SUS (' || ROUND(NEW."Projected SUS", 1) || ') for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_projected_sus');
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The Projected SUS for "' || proj_name || '" is ' || ROUND(NEW."Projected SUS", 1) || ', which is below the threshold of 68.', 'system_updates', true, now(), 'all', notif_metadata);
    END IF;
  END IF;
  
  -- Check CSAT < 75%
  IF NEW.csat IS NOT NULL AND NEW.csat < 75 THEN
    notif_title := 'Low CSAT (' || ROUND(NEW.csat, 1) || '%) for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_csat');
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The CSAT for "' || proj_name || '" is ' || ROUND(NEW.csat, 1) || '%, which is below the threshold of 75%.', 'system_updates', true, now(), 'all', notif_metadata);
    END IF;
  END IF;
  
  -- Check CSAT Index < 75%
  IF NEW."CSAT Index" IS NOT NULL AND NEW."CSAT Index" < 75 THEN
    notif_title := 'Low CSAT Index (' || ROUND(NEW."CSAT Index", 1) || '%) for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_csat_index');
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The CSAT Index for "' || proj_name || '" is ' || ROUND(NEW."CSAT Index", 1) || '%, which is below the threshold of 75%.', 'system_updates', true, now(), 'all', notif_metadata);
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;
