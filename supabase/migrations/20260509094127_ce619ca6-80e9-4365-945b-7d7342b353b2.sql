-- Prevent privilege escalation and email verification bypass via direct profile updates.
-- Users can still update their own profile, but sensitive columns are locked unless caller is superadmin or service_role.

CREATE OR REPLACE FUNCTION public.prevent_profile_sensitive_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_privileged boolean;
BEGIN
  -- Allow service role / superuser bypass (triggers from edge functions using service role)
  IF current_setting('role', true) = 'service_role' OR session_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  is_privileged := public.has_role(auth.uid(), 'superadmin'::app_role);

  IF NOT is_privileged THEN
    -- Lock sensitive fields to their previous values
    IF NEW.user_type IS DISTINCT FROM OLD.user_type THEN
      NEW.user_type := OLD.user_type;
    END IF;
    IF NEW.email_verified IS DISTINCT FROM OLD.email_verified THEN
      NEW.email_verified := OLD.email_verified;
    END IF;
    IF NEW.work_email IS DISTINCT FROM OLD.work_email THEN
      NEW.work_email := OLD.work_email;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_profile_sensitive_updates_trigger ON public.profiles;
CREATE TRIGGER prevent_profile_sensitive_updates_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.prevent_profile_sensitive_updates();