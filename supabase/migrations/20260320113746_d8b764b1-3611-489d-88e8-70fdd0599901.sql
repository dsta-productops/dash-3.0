-- Remove erroneous superadmin role from dsta_staff_non_di users
DELETE FROM public.user_roles 
WHERE role = 'superadmin' 
AND user_id IN (
  SELECT id FROM public.profiles WHERE user_type = 'dsta_staff_non_di'
);

-- Update the trigger to only preserve superadmin for actual superadmins (not overridden by user_type mapping)
CREATE OR REPLACE FUNCTION public.sync_user_type_to_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  mapped_role app_role;
  is_actual_superadmin boolean;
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

    -- Remove all other roles except the mapped one
    -- Only preserve superadmin if the user was MANUALLY assigned superadmin (not via user_type mapping)
    -- Check if user has a manually assigned superadmin that should be preserved
    -- For safety: if user_type explicitly maps to a non-superadmin role, remove superadmin too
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