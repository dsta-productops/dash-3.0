-- Drop triggers that notify on team member assignment/unassignment
DROP TRIGGER IF EXISTS on_project_assignment ON public.project_team_members;
DROP TRIGGER IF EXISTS on_project_unassignment ON public.project_team_members;

-- Drop the associated functions
DROP FUNCTION IF EXISTS public.notify_project_assignment();
DROP FUNCTION IF EXISTS public.notify_project_unassignment();