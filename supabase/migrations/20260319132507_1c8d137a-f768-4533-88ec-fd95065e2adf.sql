
-- Add display_name column to user_roles (column was added in previous partial migration)
-- Safe: will no-op if already exists
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='user_roles' AND column_name='display_name') THEN
    ALTER TABLE public.user_roles ADD COLUMN display_name text;
  END IF;
END $$;

-- Backfill display_name from profiles
UPDATE public.user_roles ur
SET display_name = p.display_name
FROM public.profiles p
WHERE ur.user_id = p.id;

-- Trigger: when profiles.user_type changes, sync to user_roles
CREATE OR REPLACE FUNCTION public.sync_user_type_to_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  mapped_role app_role;
BEGIN
  IF NEW.user_type IS DISTINCT FROM OLD.user_type THEN
    CASE NEW.user_type
      WHEN 'dsta_staff_uxsc' THEN mapped_role := 'uxsc';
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
$$;

DROP TRIGGER IF EXISTS sync_profile_to_user_roles ON public.profiles;
CREATE TRIGGER sync_profile_to_user_roles
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_type_to_role();

-- Auto-fill display_name on insert
CREATE OR REPLACE FUNCTION public.sync_user_roles_display_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.display_name IS NULL THEN
    SELECT display_name INTO NEW.display_name FROM public.profiles WHERE id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_fill_user_roles_display_name ON public.user_roles;
CREATE TRIGGER auto_fill_user_roles_display_name
  BEFORE INSERT ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_user_roles_display_name();
