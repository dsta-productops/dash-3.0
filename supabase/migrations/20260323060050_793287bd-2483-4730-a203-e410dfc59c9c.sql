
-- Disable notify_new_test_result
CREATE OR REPLACE FUNCTION public.notify_new_test_result()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Project notifications disabled
  RETURN NEW;
END;
$function$;

-- Disable notify_project_change
CREATE OR REPLACE FUNCTION public.notify_project_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Project notifications disabled
  RETURN NEW;
END;
$function$;

-- Disable notify_survey_started
CREATE OR REPLACE FUNCTION public.notify_survey_started()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Project notifications disabled
  RETURN NEW;
END;
$function$;
