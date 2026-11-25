-- RECONSTRUCTION EDIT: originally an unconditional INSERT for one specific prod user. Guarded so it is a
-- no-op on databases (like dev) where that auth user does not exist.
INSERT INTO public.user_roles (user_id, role, display_name)
SELECT 'b0117a08-93f1-496c-97d0-db9a8df5697f', 'mc', 'Alvin Loh'
WHERE EXISTS (SELECT 1 FROM auth.users WHERE id = 'b0117a08-93f1-496c-97d0-db9a8df5697f')
ON CONFLICT (user_id, role) DO NOTHING;
