-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Allow public update access to survey response team remarks" ON public.survey_responses;

-- Create a more permissive RLS policy for team_remarks updates  
CREATE POLICY "Allow public update access to survey response team remarks" 
ON public.survey_responses 
FOR UPDATE 
USING (true)
WITH CHECK (true);