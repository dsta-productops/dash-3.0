
CREATE OR REPLACE FUNCTION public.check_metrics_threshold()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- All metrics threshold notifications have been removed
  RETURN NEW;
END;
$function$;
