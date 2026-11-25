
-- 1. Trigger: notify on new survey response
CREATE OR REPLACE FUNCTION public.notify_new_test_result()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  notif_title TEXT;
BEGIN
  notif_title := 'New test response submitted for ' || COALESCE(NEW.project_name, 'Unknown Project');
  
  -- 24h dedup
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'system_updates'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at)
    VALUES (
      notif_title,
      'A new test response has been submitted for ' || COALESCE(NEW.project_name, 'Unknown Project') || '.',
      'system_updates',
      true,
      now()
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_new_test_result
AFTER INSERT ON public.survey_responses
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_test_result();

-- 2. Trigger: notify on project add/update
CREATE OR REPLACE FUNCTION public.notify_project_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  notif_title TEXT;
  notif_content TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    notif_title := 'New project added: ' || NEW.name;
    notif_content := 'A new project "' || NEW.name || '" has been added.';
  ELSIF TG_OP = 'UPDATE' THEN
    -- Only trigger if name or status changed
    IF OLD.name IS NOT DISTINCT FROM NEW.name AND OLD.project_status IS NOT DISTINCT FROM NEW.project_status THEN
      RETURN NEW;
    END IF;
    notif_title := 'Project ' || NEW.name || ' has been updated';
    notif_content := 'Project "' || NEW.name || '" has been updated.';
  END IF;
  
  -- 24h dedup
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'system_updates'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at)
    VALUES (notif_title, notif_content, 'system_updates', true, now());
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_project_change
AFTER INSERT OR UPDATE ON public.projects
FOR EACH ROW
EXECUTE FUNCTION public.notify_project_change();

-- 3. Trigger: check metrics thresholds
CREATE OR REPLACE FUNCTION public.check_metrics_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  notif_title TEXT;
  proj_name TEXT;
BEGIN
  -- Skip if no responses
  IF NEW.response_count IS NULL OR NEW.response_count = 0 THEN
    RETURN NEW;
  END IF;
  
  proj_name := COALESCE(NEW.project_name, 'Unknown Project');
  
  -- Check SUS < 68
  IF NEW."SUS" IS NOT NULL AND NEW."SUS" < 68 THEN
    notif_title := 'Low SUS score (' || ROUND(NEW."SUS", 1) || ') detected for ' || proj_name;
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at)
      VALUES (notif_title, 'The SUS score for "' || proj_name || '" is ' || ROUND(NEW."SUS", 1) || ', which is below the threshold of 68.', 'system_updates', true, now());
    END IF;
  END IF;
  
  -- Check Projected SUS < 68
  IF NEW."Projected SUS" IS NOT NULL AND NEW."Projected SUS" < 68 THEN
    notif_title := 'Low Projected SUS (' || ROUND(NEW."Projected SUS", 1) || ') detected for ' || proj_name;
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at)
      VALUES (notif_title, 'The Projected SUS for "' || proj_name || '" is ' || ROUND(NEW."Projected SUS", 1) || ', which is below the threshold of 68.', 'system_updates', true, now());
    END IF;
  END IF;
  
  -- Check CSAT < 75%
  IF NEW.csat IS NOT NULL AND NEW.csat < 75 THEN
    notif_title := 'Low CSAT (' || ROUND(NEW.csat, 1) || '%) detected for ' || proj_name;
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at)
      VALUES (notif_title, 'The CSAT for "' || proj_name || '" is ' || ROUND(NEW.csat, 1) || '%, which is below the threshold of 75%.', 'system_updates', true, now());
    END IF;
  END IF;
  
  -- Check CSAT Index < 75%
  IF NEW."CSAT Index" IS NOT NULL AND NEW."CSAT Index" < 75 THEN
    notif_title := 'Low CSAT Index (' || ROUND(NEW."CSAT Index", 1) || '%) detected for ' || proj_name;
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'system_updates'
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at)
      VALUES (notif_title, 'The CSAT Index for "' || proj_name || '" is ' || ROUND(NEW."CSAT Index", 1) || '%, which is below the threshold of 75%.', 'system_updates', true, now());
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_check_metrics_threshold
AFTER INSERT OR UPDATE ON public.survey_metrics
FOR EACH ROW
EXECUTE FUNCTION public.check_metrics_threshold();
