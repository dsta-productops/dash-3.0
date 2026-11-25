
-- Update sync_user_type_to_role trigger to handle 'vendor' user_type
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
      WHEN 'iwf_di' THEN mapped_role := 'user_iwf';
      WHEN 'vendor' THEN mapped_role := 'user_vendor';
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

-- Update RLS policy to allow user_vendor as a safe self-assignable role
DROP POLICY IF EXISTS "Users can insert own safe roles" ON public.user_roles;
CREATE POLICY "Users can insert own safe roles"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.uid() = user_id) AND (role = ANY (ARRAY['user_di'::app_role, 'user_non_di'::app_role, 'dsta_user'::app_role, 'user_iwf'::app_role, 'user_vendor'::app_role]))
  );
