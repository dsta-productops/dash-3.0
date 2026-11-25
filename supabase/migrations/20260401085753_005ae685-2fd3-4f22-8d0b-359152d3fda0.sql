-- Helper function to check project membership
CREATE OR REPLACE FUNCTION public.is_project_member(_user_id uuid, _project_id text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_team_members WHERE team_member_id = _user_id AND project_id = _project_id
  ) OR EXISTS (
    SELECT 1 FROM profiles WHERE id = _user_id AND _project_id = ANY(onboarding_project)
  )
$$;

-- Allow project members to delete their project's surveys
CREATE POLICY "Project members can delete surveys"
ON public.surveys FOR DELETE TO authenticated
USING (is_project_member(auth.uid(), project_id));

-- Allow project members to delete responses for their project's surveys
CREATE POLICY "Project members can delete survey responses"
ON public.survey_responses FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM surveys WHERE id = survey_id AND is_project_member(auth.uid(), project_id)
));

-- Allow project members to delete survey metrics for their project's surveys
CREATE POLICY "Project members can delete survey metrics"
ON public.survey_metrics FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM surveys WHERE id = survey_id AND is_project_member(auth.uid(), project_id)
));