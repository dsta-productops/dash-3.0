
-- Trigger to notify when a project is assigned to a user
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
BEGIN
  v_project_name := COALESCE(NEW.project_name, 'a project');
  notif_title := 'You have been assigned to project "' || v_project_name || '"';
  notif_content := 'You have been assigned to project "' || v_project_name || '".';
  notif_metadata := jsonb_build_object('project_id', NEW.project_id, 'action', 'assigned');

  -- Dedup check
  IF NOT EXISTS (
    SELECT 1 FROM public.announcements
    WHERE title = notif_title
      AND category = 'project'
      AND created_at > now() - interval '24 hours'
  ) THEN
    INSERT INTO public.announcements (title, content, category, is_published, published_at, visibility, metadata)
    VALUES (notif_title, notif_content, 'project', true, now(), ARRAY['user']::text[], notif_metadata);
  END IF;

  RETURN NEW;
END;
$function$;

CREATE TRIGGER on_project_assignment
  AFTER INSERT ON public.project_team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_project_assignment();
