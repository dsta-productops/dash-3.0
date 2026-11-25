-- Add UPDATE policy for surveys table to allow editing of survey details
CREATE POLICY "Allow public update access to surveys" 
ON public.surveys 
FOR UPDATE 
USING (true)
WITH CHECK (true);