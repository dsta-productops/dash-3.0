
-- Step 1: Add target_user_id column
ALTER TABLE public.announcements ADD COLUMN target_user_id uuid;

-- Step 2: Update notify_project_assignment trigger function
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
BEGIN
  v_project_name := COALESCE(NEW.project_name, 'a project');
  notif_title := 'You have been assigned to project "' || v_project_name || '"';
  notif_content := 'You have been assigned to project "' || v_project_name || '".';
  notif_metadata := jsonb_build_object('project_id', NEW.project_id, 'action', 'assigned');

  -- Look up user UUID from nominal_roll email -> profiles
  SELECT p.id INTO v_target_user_id
  FROM public.nominal_roll nr
  JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
  WHERE nr.id = NEW.team_member_id
  LIMIT 1;

  -- Dedup check
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'project'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, v_target_user_id);
  END IF;

  RETURN NEW;
END;
$function$;

-- Step 3: Update notify_project_unassignment trigger function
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
BEGIN
  v_project_name := COALESCE(OLD.project_name, 'a project');
  notif_title := 'You have been removed from project "' || v_project_name || '"';
  notif_content := 'You have been removed from project "' || v_project_name || '".';
  notif_metadata := jsonb_build_object('project_id', OLD.project_id, 'action', 'unassigned');

  -- Look up user UUID from nominal_roll email -> profiles
  SELECT p.id INTO v_target_user_id
  FROM public.nominal_roll nr
  JOIN public.profiles p ON (p.work_email = nr.email_address OR p.email = nr.email_address)
  WHERE nr.id = OLD.team_member_id
  LIMIT 1;

  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title AND category = 'project' AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata, target_user_id)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['all']::text[], notif_metadata, v_target_user_id);
  END IF;

  RETURN OLD;
END;
$function$;
