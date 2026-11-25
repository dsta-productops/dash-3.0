
-- survey_metrics: enable RLS and drop permissive public policies
ALTER TABLE public.survey_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public delete access to survey metrics" ON public.survey_metrics;
DROP POLICY IF EXISTS "Allow public read access to survey metrics" ON public.survey_metrics;
DROP POLICY IF EXISTS "Project members can delete survey metrics" ON public.survey_metrics;

CREATE POLICY "Authenticated users can read survey metrics"
ON public.survey_metrics FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Admins can insert survey metrics"
ON public.survey_metrics FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

CREATE POLICY "Admins can update survey metrics"
ON public.survey_metrics FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

CREATE POLICY "Admins can delete survey metrics"
ON public.survey_metrics FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role));

-- project_team_members: ensure RLS enabled and drop any lingering public policies
ALTER TABLE public.project_team_members ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname='public' AND tablename='project_team_members'
      AND 'public' = ANY(roles)
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.project_team_members', pol.policyname);
  END LOOP;
END $$;
