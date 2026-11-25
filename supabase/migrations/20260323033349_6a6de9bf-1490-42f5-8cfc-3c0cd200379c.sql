
-- Add target_user_name column to announcements
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS target_user_name text;

-- Drop and recreate notify_project_change to target team members
CREATE OR REPLACE FUNCTION public.notify_project_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_content TEXT;
  notif_metadata JSONB;
  rec RECORD;
BEGIN
  IF TG_OP = 'INSERT' THEN
    notif_title := 'New project created: ' || NEW.name;
    notif_content := 'A new project "' || NEW.name || '" has been created.';
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'created');

    -- Notify all team members of this project
    FOR rec IN
      SELECT DISTINCT p.id AS user_id, p.display_name
      FROM public.project_team_members ptm
      JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
      JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
      WHERE ptm.project_id = NEW.id AND nr.email_address IS NOT NULL
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.announcements
        WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id
          AND created_at > now() - interval '24 hours'
      ) THEN
        INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
        VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
      END IF;
    END LOOP;

    -- Also create a non-targeted notification for UXSC/superadmin visibility
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.name IS NOT DISTINCT FROM NEW.name AND OLD.project_status IS NOT DISTINCT FROM NEW.project_status THEN
      RETURN NEW;
    END IF;
    notif_title := 'Project "' || NEW.name || '" has been updated';
    notif_content := 'Project "' || NEW.name || '" has been updated.';
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'updated');

    -- Notify all team members of this project
    FOR rec IN
      SELECT DISTINCT p.id AS user_id, p.display_name
      FROM public.project_team_members ptm
      JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
      JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
      WHERE ptm.project_id = NEW.id AND nr.email_address IS NOT NULL
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.announcements
        WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id
          AND created_at > now() - interval '24 hours'
      ) THEN
        INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
        VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;

-- Drop and recreate notify_project_assignment to also match by name
CREATE OR REPLACE FUNCTION public.notify_project_assignment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_content TEXT;
  notif_metadata JSONB;
  v_project_name TEXT;
  v_target_user_id UUID;
  v_target_user_name TEXT;
  v_member_name TEXT;
BEGIN
  v_project_name := COALESCE(NEW.project_name, 'a project');
  notif_title := 'You have been assigned to project "' || v_project_name || '"';
  notif_content := 'You have been assigned to project "' || v_project_name || '".';
  notif_metadata := jsonb_build_object('project_id', NEW.project_id, 'action', 'assigned');

  -- Get team member name
  SELECT name INTO v_member_name FROM public.nominal_roll WHERE id = NEW.team_member_id;

  -- Look up user UUID: try email first, then name
  SELECT p.id, p.display_name INTO v_target_user_id, v_target_user_name
  FROM public.nominal_roll nr
  JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
  WHERE nr.id = NEW.team_member_id AND nr.email_address IS NOT NULL
  LIMIT 1;

  -- Fallback: match by name if no email match
  IF v_target_user_id IS NULL AND v_member_name IS NOT NULL THEN
    SELECT p.id, p.display_name INTO v_target_user_id, v_target_user_name
    FROM public.profiles p
    WHERE p.display_name = v_member_name
    LIMIT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours'
      AND (target_user_id = v_target_user_id OR (v_target_user_id IS NULL AND target_user_id IS NULL))
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, v_target_user_id, COALESCE(v_target_user_name, v_member_name));
  END IF;

  RETURN NEW;
END;
$function$;

-- Drop and recreate notify_project_unassignment to also match by name
CREATE OR REPLACE FUNCTION public.notify_project_unassignment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_content TEXT;
  notif_metadata JSONB;
  v_project_name TEXT;
  v_target_user_id UUID;
  v_target_user_name TEXT;
  v_member_name TEXT;
BEGIN
  v_project_name := COALESCE(OLD.project_name, 'a project');
  notif_title := 'You have been removed from project "' || v_project_name || '"';
  notif_content := 'You have been removed from project "' || v_project_name || '".';
  notif_metadata := jsonb_build_object('project_id', OLD.project_id, 'action', 'unassigned');

  -- Get team member name
  SELECT name INTO v_member_name FROM public.nominal_roll WHERE id = OLD.team_member_id;

  -- Look up user UUID: try email first, then name
  SELECT p.id, p.display_name INTO v_target_user_id, v_target_user_name
  FROM public.nominal_roll nr
  JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
  WHERE nr.id = OLD.team_member_id AND nr.email_address IS NOT NULL
  LIMIT 1;

  -- Fallback: match by name if no email match
  IF v_target_user_id IS NULL AND v_member_name IS NOT NULL THEN
    SELECT p.id, p.display_name INTO v_target_user_id, v_target_user_name
    FROM public.profiles p
    WHERE p.display_name = v_member_name
    LIMIT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours'
      AND (target_user_id = v_target_user_id OR (v_target_user_id IS NULL AND target_user_id IS NULL))
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, v_target_user_id, COALESCE(v_target_user_name, v_member_name));
  END IF;

  RETURN OLD;
END;
$function$;

-- Update notify_survey_started to target team members
CREATE OR REPLACE FUNCTION public.notify_survey_started()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_metadata JSONB;
  notif_content TEXT;
  rec RECORD;
BEGIN
  notif_title := 'Survey started for "' || NEW.project_name || '" (' || NEW.testing_type || ' test)';
  notif_content := 'A ' || NEW.testing_type || ' test survey for "' || NEW.project_name || '" has started and is open until ' || to_char(NEW.end_date, 'DD Mon YYYY') || '.';
  notif_metadata := jsonb_build_object('project_id', NEW.project_id, 'survey_id', NEW.id, 'action', 'survey_started');

  -- Notify each team member
  FOR rec IN
    SELECT DISTINCT p.id AS user_id, p.display_name
    FROM public.project_team_members ptm
    JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
    JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
    WHERE ptm.project_id = NEW.project_id AND nr.email_address IS NOT NULL
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
    END IF;
  END LOOP;

  -- Also a non-targeted one for admins
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
  END IF;

  RETURN NEW;
END;
$function$;

-- Update notify_new_test_result to target team members
CREATE OR REPLACE FUNCTION public.notify_new_test_result()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  notif_title TEXT;
  notif_metadata JSONB;
  notif_content TEXT;
  v_project_id TEXT;
  rec RECORD;
BEGIN
  notif_title := 'New test response submitted for "' || COALESCE(NEW.project_name, 'Unknown Project') || '"';
  notif_content := 'A new test response has been submitted for "' || COALESCE(NEW.project_name, 'Unknown Project') || '".';
  SELECT project_id INTO v_project_id FROM public.surveys WHERE id = NEW.survey_id;
  notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'survey_id', NEW.survey_id, 'action', 'test_response');

  -- Notify each team member
  IF v_project_id IS NOT NULL THEN
    FOR rec IN
      SELECT DISTINCT p.id AS user_id, p.display_name
      FROM public.project_team_members ptm
      JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
      JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
      WHERE ptm.project_id = v_project_id AND nr.email_address IS NOT NULL
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.announcements
        WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id
          AND created_at > now() - interval '24 hours'
      ) THEN
        INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
        VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
      END IF;
    END LOOP;
  END IF;

  -- Also a non-targeted one for admins
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
  END IF;

  RETURN NEW;
END;
$function$;

-- Update check_metrics_threshold to target team members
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
  notif_content TEXT;
  rec RECORD;
BEGIN
  IF NEW.response_count IS NULL OR NEW.response_count = 0 THEN RETURN NEW; END IF;
  proj_name := COALESCE(NEW.project_name, 'Unknown Project');
  SELECT s.project_id INTO v_project_id FROM public.surveys s WHERE s.id = NEW.survey_id;

  -- Helper: for each threshold breach, notify team members
  -- SUS < 68
  IF NEW."SUS" IS NOT NULL AND NEW."SUS" < 68 THEN
    notif_title := 'Low SUS score (' || ROUND(NEW."SUS", 1) || ') for "' || proj_name || '"';
    notif_content := 'The SUS score for "' || proj_name || '" is ' || ROUND(NEW."SUS", 1) || ', which is below the threshold of 68.';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_sus');

    IF v_project_id IS NOT NULL THEN
      FOR rec IN
        SELECT DISTINCT p.id AS user_id, p.display_name
        FROM public.project_team_members ptm
        JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
        JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
        WHERE ptm.project_id = v_project_id AND nr.email_address IS NOT NULL
      LOOP
        IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id AND created_at > now() - interval '24 hours') THEN
          INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
          VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
        END IF;
      END LOOP;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
    END IF;
  END IF;

  -- Projected SUS < 68
  IF NEW."Projected SUS" IS NOT NULL AND NEW."Projected SUS" < 68 THEN
    notif_title := 'Low Projected SUS (' || ROUND(NEW."Projected SUS", 1) || ') for "' || proj_name || '"';
    notif_content := 'The Projected SUS for "' || proj_name || '" is ' || ROUND(NEW."Projected SUS", 1) || ', which is below the threshold of 68.';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_projected_sus');

    IF v_project_id IS NOT NULL THEN
      FOR rec IN
        SELECT DISTINCT p.id AS user_id, p.display_name
        FROM public.project_team_members ptm
        JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
        JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
        WHERE ptm.project_id = v_project_id AND nr.email_address IS NOT NULL
      LOOP
        IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id AND created_at > now() - interval '24 hours') THEN
          INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
          VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
        END IF;
      END LOOP;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
    END IF;
  END IF;

  -- CSAT < 75
  IF NEW.csat IS NOT NULL AND NEW.csat < 75 THEN
    notif_title := 'Low CSAT (' || ROUND(NEW.csat, 1) || '%) for "' || proj_name || '"';
    notif_content := 'The CSAT for "' || proj_name || '" is ' || ROUND(NEW.csat, 1) || '%, which is below the threshold of 75%.';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_csat');

    IF v_project_id IS NOT NULL THEN
      FOR rec IN
        SELECT DISTINCT p.id AS user_id, p.display_name
        FROM public.project_team_members ptm
        JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
        JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
        WHERE ptm.project_id = v_project_id AND nr.email_address IS NOT NULL
      LOOP
        IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id AND created_at > now() - interval '24 hours') THEN
          INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
          VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
        END IF;
      END LOOP;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
    END IF;
  END IF;

  -- CSAT Index < 75
  IF NEW."CSAT Index" IS NOT NULL AND NEW."CSAT Index" < 75 THEN
    notif_title := 'Low CSAT Index (' || ROUND(NEW."CSAT Index", 1) || '%) for "' || proj_name || '"';
    notif_content := 'The CSAT Index for "' || proj_name || '" is ' || ROUND(NEW."CSAT Index", 1) || '%, which is below the threshold of 75%.';
    notif_metadata := jsonb_build_object('project_id', COALESCE(v_project_id, ''), 'action', 'low_csat_index');

    IF v_project_id IS NOT NULL THEN
      FOR rec IN
        SELECT DISTINCT p.id AS user_id, p.display_name
        FROM public.project_team_members ptm
        JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
        JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
        WHERE ptm.project_id = v_project_id AND nr.email_address IS NOT NULL
      LOOP
        IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id = rec.user_id AND created_at > now() - interval '24 hours') THEN
          INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id, target_user_name)
          VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, rec.user_id, rec.display_name);
        END IF;
      END LOOP;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.announcements WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL AND created_at > now() - interval '24 hours') THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin', 'uxsc']::text[], notif_metadata);
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;
