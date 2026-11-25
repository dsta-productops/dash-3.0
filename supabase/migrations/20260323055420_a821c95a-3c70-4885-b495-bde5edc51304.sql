
-- Update notify_new_test_result: remove 'uxsc' from non-targeted admin notification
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

  -- Non-targeted notification for superadmin only (not uxsc)
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin']::text[], notif_metadata);
  END IF;

  RETURN NEW;
END;
$function$;

-- Update notify_project_change: remove 'uxsc' from non-targeted admin notification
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

    -- Non-targeted for superadmin only
    IF NOT EXISTS (
      SELECT 1 FROM public.announcements
      WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL
        AND created_at > now() - interval '24 hours'
    ) THEN
      INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
      VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin']::text[], notif_metadata);
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.name IS NOT DISTINCT FROM NEW.name AND OLD.project_status IS NOT DISTINCT FROM NEW.project_status THEN
      RETURN NEW;
    END IF;
    notif_title := 'Project "' || NEW.name || '" has been updated';
    notif_content := 'Project "' || NEW.name || '" has been updated.';
    notif_metadata := jsonb_build_object('project_id', NEW.id, 'action', 'updated');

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

-- Update notify_survey_started: remove 'uxsc' from non-targeted admin notification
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

  -- Non-targeted for superadmin only
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND target_user_id IS NULL
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['superadmin']::text[], notif_metadata);
  END IF;

  RETURN NEW;
END;
$function$;
