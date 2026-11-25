-- Add DELETE policies for surveys table to allow deletion of manually uploaded surveys
CREATE POLICY "Allow public delete access to surveys" 
ON public.surveys 
FOR DELETE 
USING (true);

-- Add DELETE policies for survey_responses table if not already present
CREATE POLICY "Allow public delete access to survey responses" 
ON public.survey_responses 
FOR DELETE 
USING (true);

-- Add DELETE policies for survey_metrics table if not already present  
CREATE POLICY "Allow public delete access to survey metrics"
ON public.survey_metrics 
FOR DELETE 
USING (true);