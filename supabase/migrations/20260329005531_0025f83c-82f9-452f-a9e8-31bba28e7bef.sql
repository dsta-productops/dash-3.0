CREATE POLICY "Superadmins can read all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role));