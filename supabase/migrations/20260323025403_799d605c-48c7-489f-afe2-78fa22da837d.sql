
-- Rename user_type enum values
ALTER TYPE public.user_type RENAME VALUE 'dsta_staff_uxsc' TO 'di_uxsc';
ALTER TYPE public.user_type RENAME VALUE 'dsta_staff_regular' TO 'di_member';

-- Rename app_role enum values
ALTER TYPE public.app_role RENAME VALUE 'user' TO 'user_di';
ALTER TYPE public.app_role RENAME VALUE 'dsta_staff' TO 'user_non_di';

-- Update existing allowed_email_domains data
UPDATE public.allowed_email_domains
SET allowed_roles = array_replace(allowed_roles, 'user', 'user_di');

UPDATE public.allowed_email_domains
SET allowed_roles = array_replace(allowed_roles, 'dsta_staff', 'user_non_di');

-- Update existing announcements visibility
UPDATE public.announcements
SET visibility = array_replace(visibility, 'user', 'user_di')
WHERE 'user' = ANY(visibility);

UPDATE public.announcements
SET visibility = array_replace(visibility, 'dsta_staff', 'user_non_di')
WHERE 'dsta_staff' = ANY(visibility);

-- Update sync_user_type_to_role trigger function with new enum values
CREATE OR REPLACE FUNCTION public.sync_user_type_to_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  mapped_role app_role;
BEGIN
  IF NEW.user_type IS DISTINCT FROM OLD.user_type THEN
    CASE NEW.user_type
      WHEN 'di_uxsc' THEN mapped_role := 'uxsc';
      WHEN 'dsta_staff_non_di' THEN mapped_role := 'user_non_di';
      ELSE mapped_role := 'user_di';
    END CASE;

    INSERT INTO public.user_roles (user_id, role, display_name)
    VALUES (NEW.id, mapped_role, NEW.display_name)
    ON CONFLICT (user_id, role) DO UPDATE SET display_name = EXCLUDED.display_name;

    DELETE FROM public.user_roles
    WHERE user_id = NEW.id
      AND role != mapped_role;
  END IF;

  IF NEW.display_name IS DISTINCT FROM OLD.display_name THEN
    UPDATE public.user_roles SET display_name = NEW.display_name WHERE user_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$function$;
