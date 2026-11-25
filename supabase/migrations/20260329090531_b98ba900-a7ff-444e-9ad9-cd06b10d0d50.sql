
-- Drop the overly permissive self-insert policy
DROP POLICY IF EXISTS "Users can insert own roles" ON public.user_roles;

-- Create a restricted policy: users can only self-assign safe roles (not superadmin/uxsc)
CREATE POLICY "Users can insert own safe roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND role IN ('user_di', 'user_non_di', 'dsta_user')
);
