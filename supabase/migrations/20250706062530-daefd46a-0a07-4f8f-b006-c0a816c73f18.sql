-- Update project STK id from 's2' to 'stk' by creating new record and updating references

-- First, create a new project record with the desired ID
INSERT INTO public.projects (id, name, chapter_id, is_archived, project_type, portfolio_id, portfolio_name, programme_id, programme_name, vendor_ux_team_size)
SELECT 'stk', name, chapter_id, is_archived, project_type, portfolio_id, portfolio_name, programme_id, programme_name, vendor_ux_team_size
FROM public.projects 
WHERE id = 's2' AND name = 'STK';

-- Update all foreign key references to point to the new ID
UPDATE public.project_team_members SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.surveys SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.objectives SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.scorecards SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.custom_metrics_desirability SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.custom_metrics_usability SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.custom_metrics_utility SET project_id = 'stk' WHERE project_id = 's2';
UPDATE public.vendor_ux_team SET project_id = 'stk' WHERE project_id = 's2';

-- Finally, delete the old project record
DELETE FROM public.projects WHERE id = 's2' AND name = 'STK';