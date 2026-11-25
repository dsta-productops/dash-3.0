-- Update project STK id from 's2' to 'stk' including all foreign key references

-- First, update project_team_members table
UPDATE public.project_team_members 
SET project_id = 'stk' 
WHERE project_id = 's2';

-- Update surveys table
UPDATE public.surveys 
SET project_id = 'stk' 
WHERE project_id = 's2';

-- Update survey_responses table (if any references exist)
UPDATE public.survey_responses 
SET project_name = 'STK'
WHERE project_name = 'STK' AND EXISTS (
  SELECT 1 FROM public.surveys WHERE id = survey_responses.survey_id AND project_id = 's2'
);

-- Update objectives table
UPDATE public.objectives 
SET project_id = 'stk' 
WHERE project_id = 's2';

-- Update scorecards table
UPDATE public.scorecards 
SET project_id = 'stk' 
WHERE project_id = 's2';

-- Update custom metrics tables
UPDATE public.custom_metrics_desirability 
SET project_id = 'stk' 
WHERE project_id = 's2';

UPDATE public.custom_metrics_usability 
SET project_id = 'stk' 
WHERE project_id = 's2';

UPDATE public.custom_metrics_utility 
SET project_id = 'stk' 
WHERE project_id = 's2';

-- Update vendor_ux_team table
UPDATE public.vendor_ux_team 
SET project_id = 'stk' 
WHERE project_id = 's2';

-- Finally, update the projects table
UPDATE public.projects 
SET id = 'stk' 
WHERE id = 's2' AND name = 'STK';