DROP POLICY IF EXISTS "Allow service role delete profiles" ON public.profiles;

CREATE POLICY "Superadmins can delete profiles"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role));