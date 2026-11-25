
-- ============ SURVEYS TABLE ============
DROP POLICY IF EXISTS "Allow public delete access to surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public insert access to surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public read access to surveys" ON public.surveys;
DROP POLICY IF EXISTS "Allow public update access to surveys" ON public.surveys;

CREATE POLICY "Authenticated users can read surveys" ON public.surveys
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert surveys" ON public.surveys
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Admins can update surveys" ON public.surveys
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

CREATE POLICY "Admins can delete surveys" ON public.surveys
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

-- ============ SURVEY_RESPONSES TABLE ============
DROP POLICY IF EXISTS "Allow public delete access to survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public insert access to survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public read access to survey responses" ON public.survey_responses;
DROP POLICY IF EXISTS "Allow public update access to survey response team remarks" ON public.survey_responses;

CREATE POLICY "Authenticated users can read survey responses" ON public.survey_responses
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert survey responses" ON public.survey_responses
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Admins can update survey responses" ON public.survey_responses
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

CREATE POLICY "Admins can delete survey responses" ON public.survey_responses
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
