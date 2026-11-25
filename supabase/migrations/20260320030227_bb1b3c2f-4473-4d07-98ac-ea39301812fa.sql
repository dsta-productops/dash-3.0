
-- Trigger: notify when a new survey is created (survey duration has begun)
CREATE OR REPLACE FUNCTION public.notify_survey_started()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  notif_title TEXT;
BEGIN
  notif_title := 'Survey started for ' || NEW.project_name || ' (' || NEW.testing_type || ' test)';
  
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
      'A ' || NEW.testing_type || ' test survey for "' || NEW.project_name || '" has started and is open until ' || to_char(NEW.end_date, 'DD Mon YYYY') || '.',
      'system_updates',
      true,
      now()
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_survey_started
AFTER INSERT ON public.surveys
FOR EACH ROW
EXECUTE FUNCTION public.notify_survey_started();
