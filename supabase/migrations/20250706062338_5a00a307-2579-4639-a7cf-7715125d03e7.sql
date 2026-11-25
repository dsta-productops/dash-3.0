-- Update project STK id from 's2' to 'stk'
UPDATE public.projects 
SET id = 'stk' 
WHERE id = 's2' AND name = 'STK';