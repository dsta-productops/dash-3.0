
-- Update notify_new_test_result to use 'project' category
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
  SELECT project_id INTO v_project_id FROM public.surveys WHERE id = NEW.survey_id;
  notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'survey_id', NEW.survey_id, 'action', 'test_response');
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, 'A new test response has been submitted for "' || COALESCE(NEW.project_name, 'Unknown Project') || '".', 'project', true, now(), ARRAY['all']::text[], notif_metadata);
  END IF;
  RETURN NEW;
END;
$function$;

-- Update notify_project_change to use 'project' category
CREATE OR REPLACE FUNCTION public.notify_project_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_content TEXT;
  notif_visibility text[];
  notif_metadata JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    notif_title := 'New project created: ' || NEW.name;
    notif_content := 'A new project "' || NEW.name || '" has been created.';
    notif_visibility := ARRAY['superadmin', 'uxsc']::text[];
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'created');
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.name IS NOT DISTINCT FROM NEW.name AND OLD.project_status IS NOT DISTINCT FROM NEW.project_status THEN
      RETURN NEW;
    END IF;
    notif_title := 'Project "' || NEW.name || '" has been updated';
    notif_content := 'Project "' || NEW.name || '" has been updated.';
    notif_visibility := ARRAY['all']::text[];
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'updated');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'project', true, now(), notif_visibility, notif_metadata);
  END IF;
  RETURN NEW;
END;
$function$;

-- Update check_metrics_threshold to use 'project' category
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
  IF NEW.response_count IS NULL OR NEW.response_count = 0 THEN RETURN NEW; END IF;
  proj_name := COALESCE(NEW.project_name, 'Unknown Project');
  SELECT s.project_id INTO v_project_id FROM public.surveys s WHERE s.id = NEW.survey_id;

  IF NEW."SUS" IS NOT NULL AND NEW."SUS" < 68 THEN
    notif_title := 'Low SUS score (' || ROUND(NEW."SUS", 1) || ') for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_sus');
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The SUS score for "' || proj_name || '" is ' || ROUND(NEW."SUS", 1) || ', which is below the threshold of 68.', 'project', true, now(), ARRAY['all']::text[], notif_metadata);
    END IF;
  END IF;

  IF NEW."Projected SUS" IS NOT NULL AND NEW."Projected SUS" < 68 THEN
    notif_title := 'Low Projected SUS (' || ROUND(NEW."Projected SUS", 1) || ') for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_projected_sus');
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The Projected SUS for "' || proj_name || '" is ' || ROUND(NEW."Projected SUS", 1) || ', which is below the threshold of 68.', 'project', true, now(), ARRAY['all']::text[], notif_metadata);
    END IF;
  END IF;

  IF NEW.csat IS NOT NULL AND NEW.csat < 75 THEN
    notif_title := 'Low CSAT (' || ROUND(NEW.csat, 1) || '%) for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_csat');
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The CSAT for "' || proj_name || '" is ' || ROUND(NEW.csat, 1) || '%, which is below the threshold of 75%.', 'project', true, now(), ARRAY['all']::text[], notif_metadata);
    END IF;
  END IF;

  IF NEW."CSAT Index" IS NOT NULL AND NEW."CSAT Index" < 75 THEN
    notif_title := 'Low CSAT Index (' || ROUND(NEW."CSAT Index", 1) || '%) for "' || proj_name || '"';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_csat_index');
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, 'The CSAT Index for "' || proj_name || '" is ' || ROUND(NEW."CSAT Index", 1) || '%, which is below the threshold of 75%.', 'project', true, now(), ARRAY['all']::text[], notif_metadata);
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Update notify_survey_started to use 'project' category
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
    WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, 'A ' || NEW.testing_type || ' test survey for "' || NEW.project_name || '" has started and is open until ' || to_char(NEW.end_date, 'DD Mon YYYY') || '.', 'project', true, now(), ARRAY['all']::text[], notif_metadata);
  END IF;
  RETURN NEW;
END;
$function$;
