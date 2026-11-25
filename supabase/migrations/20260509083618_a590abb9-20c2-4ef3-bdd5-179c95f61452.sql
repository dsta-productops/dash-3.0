
-- chapters: replace public write policies with role-restricted authenticated ones
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.chapters;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.chapters;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.chapters;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.chapters;

CREATE POLICY "Authenticated users can read chapters" ON public.chapters
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert chapters" ON public.chapters
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can update chapters" ON public.chapters
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can delete chapters" ON public.chapters
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

-- portfolios
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON public.portfolios;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.portfolios;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON public.portfolios;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.portfolios;

CREATE POLICY "Authenticated users can read portfolios" ON public.portfolios
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert portfolios" ON public.portfolios
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can update portfolios" ON public.portfolios
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can delete portfolios" ON public.portfolios
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

-- programmes
DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON public.programmes;
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.programmes;
DROP POLICY IF EXISTS "Enable update for authenticated users only" ON public.programmes;
DROP POLICY IF EXISTS "Enable read access for all users" ON public.programmes;

CREATE POLICY "Authenticated users can read programmes" ON public.programmes
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert programmes" ON public.programmes
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can update programmes" ON public.programmes
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can delete programmes" ON public.programmes
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

-- custom_question_templates
DROP POLICY IF EXISTS "Allow public delete access to custom question templates" ON public.custom_question_templates;
DROP POLICY IF EXISTS "Allow public insert access to custom question templates" ON public.custom_question_templates;
DROP POLICY IF EXISTS "Allow public update access to custom question templates" ON public.custom_question_templates;
DROP POLICY IF EXISTS "Allow public read access to custom question templates" ON public.custom_question_templates;

CREATE POLICY "Authenticated users can read question templates" ON public.custom_question_templates
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert question templates" ON public.custom_question_templates
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can update question templates" ON public.custom_question_templates
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));
CREATE POLICY "Admins and UXSC can delete question templates" ON public.custom_question_templates
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

-- custom_metrics_others
DROP POLICY IF EXISTS "Allow public delete access to custom_metrics_others" ON public.custom_metrics_others;
DROP POLICY IF EXISTS "Allow public insert access to custom_metrics_others" ON public.custom_metrics_others;
DROP POLICY IF EXISTS "Allow public update access to custom_metrics_others" ON public.custom_metrics_others;
DROP POLICY IF EXISTS "Allow public read access to custom_metrics_others" ON public.custom_metrics_others;

CREATE POLICY "Authenticated users can read custom_metrics_others" ON public.custom_metrics_others
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert custom_metrics_others" ON public.custom_metrics_others
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update custom_metrics_others" ON public.custom_metrics_others
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete custom_metrics_others" ON public.custom_metrics_others
  FOR DELETE TO authenticated USING (true);

-- scorecards: enable RLS + authenticated CRUD
ALTER TABLE public.scorecards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can read scorecards" ON public.scorecards
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert scorecards" ON public.scorecards
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update scorecards" ON public.scorecards
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete scorecards" ON public.scorecards
  FOR DELETE TO authenticated USING (true);

-- custom_metrics_ops_impact: enable RLS + authenticated CRUD
ALTER TABLE public.custom_metrics_ops_impact ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can read ops_impact metrics" ON public.custom_metrics_ops_impact
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert ops_impact metrics" ON public.custom_metrics_ops_impact
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update ops_impact metrics" ON public.custom_metrics_ops_impact
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete ops_impact metrics" ON public.custom_metrics_ops_impact
  FOR DELETE TO authenticated USING (true);
