
-- Remove duplicate triggers (the originals on_project_assignment/on_project_unassignment already exist)
DROP TRIGGER IF EXISTS trigger_notify_project_assignment ON public.project_team_members;
DROP TRIGGER IF EXISTS trigger_notify_project_unassignment ON public.project_team_members;
