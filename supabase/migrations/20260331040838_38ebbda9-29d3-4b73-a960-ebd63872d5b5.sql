
-- Update sync_work_email_to_nominal_roll to include 'vendor' user_type
CREATE OR REPLACE FUNCTION public.sync_work_email_to_nominal_roll()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.work_email IS NOT NULL AND NEW.work_email != '' AND NEW.user_type IN ('di_uxsc', 'di_member', 'vendor_di', 'iwf_di', 'vendor') THEN
    UPDATE public.nominal_roll
    SET email_address = NEW.work_email
    WHERE name = NEW.display_name
      AND is_archived = false
      AND (email_address IS NULL OR email_address = '' OR email_address IS DISTINCT FROM NEW.work_email);
  END IF;
  RETURN NEW;
END;
$function$;
