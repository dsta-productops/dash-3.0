DROP POLICY IF EXISTS "Allow public delete announcements" ON public.announcements;
DROP POLICY IF EXISTS "Allow public insert announcements" ON public.announcements;
DROP POLICY IF EXISTS "Allow public read published announcements" ON public.announcements;
DROP POLICY IF EXISTS "Allow public update announcements" ON public.announcements;

CREATE POLICY "Authenticated users can read announcements"
ON public.announcements FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Superadmins can insert announcements"
ON public.announcements FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Superadmins can update announcements"
ON public.announcements FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Superadmins can delete announcements"
ON public.announcements FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'superadmin'::app_role));