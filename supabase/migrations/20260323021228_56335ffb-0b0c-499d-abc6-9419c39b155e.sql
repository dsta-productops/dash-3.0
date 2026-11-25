
-- Recreate triggers for project assignment/unassignment notifications
CREATE TRIGGER trigger_notify_project_assignment
  AFTER INSERT ON public.project_team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_project_assignment();

CREATE TRIGGER trigger_notify_project_unassignment
  AFTER DELETE ON public.project_team_members
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_project_unassignment();
