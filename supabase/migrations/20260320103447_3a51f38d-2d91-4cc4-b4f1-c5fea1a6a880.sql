-- Rename existing dsta_user roles to dsta_staff
UPDATE public.user_roles SET role = 'dsta_staff' WHERE role = 'dsta_user';

-- Update the sync trigger to use dsta_staff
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
      WHEN 'dsta_staff_uxsc' THEN mapped_role := 'uxsc';
      WHEN 'dsta_staff_non_di' THEN mapped_role := 'dsta_staff';
      ELSE mapped_role := 'user';
    END CASE;

    INSERT INTO public.user_roles (user_id, role, display_name)
    VALUES (NEW.id, mapped_role, NEW.display_name)
    ON CONFLICT (user_id, role) DO UPDATE SET display_name = EXCLUDED.display_name;

    DELETE FROM public.user_roles
    WHERE user_id = NEW.id
      AND role != mapped_role
      AND role != 'superadmin';
  END IF;

  IF NEW.display_name IS DISTINCT FROM OLD.display_name THEN
    UPDATE public.user_roles SET display_name = NEW.display_name WHERE user_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$function$;

-- Backfill existing dsta_staff_non_di users
INSERT INTO public.user_roles (user_id, role, display_name)
SELECT p.id, 'dsta_staff', p.display_name
FROM public.profiles p
WHERE p.user_type = 'dsta_staff_non_di'
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'dsta_staff'
  )
ON CONFLICT (user_id, role) DO NOTHING;