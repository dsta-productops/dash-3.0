-- Add team_remarks column to survey_responses table
ALTER TABLE public.survey_responses 
ADD COLUMN IF NOT EXISTS team_remarks TEXT NULL;

-- Create RLS policy to allow updating team_remarks
CREATE POLICY IF NOT EXISTS "Allow public update access to survey response team remarks" 
ON public.survey_responses 
FOR UPDATE 
USING (true)
WITH CHECK (true);