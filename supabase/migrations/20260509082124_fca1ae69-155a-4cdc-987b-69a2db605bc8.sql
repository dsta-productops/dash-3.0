DROP POLICY IF EXISTS "Enable insert access for all users" ON public.projects;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.projects;
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.projects;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.projects;

CREATE POLICY "Authenticated users can read projects"
ON public.projects FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and UXSC can insert projects"
ON public.projects FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

CREATE POLICY "Admins and UXSC can update projects"
ON public.projects FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

CREATE POLICY "Admins and UXSC can delete projects"
ON public.projects FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));