
CREATE OR REPLACE FUNCTION public.sync_work_email_to_nominal_roll()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.work_email IS NOT NULL AND NEW.work_email != '' AND NEW.user_type IN ('di_uxsc', 'di_member', 'vendor_di') THEN
    UPDATE public.nominal_roll
    SET email_address = NEW.work_email
    WHERE name = NEW.display_name
      AND is_archived = false
      AND (email_address IS NULL OR email_address = '' OR email_address IS DISTINCT FROM NEW.work_email);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_work_email_to_nominal_roll_trigger ON public.profiles;
CREATE TRIGGER sync_work_email_to_nominal_roll_trigger
  AFTER INSERT OR UPDATE OF work_email, display_name, onboarding_completed, user_type
  ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_work_email_to_nominal_roll();
